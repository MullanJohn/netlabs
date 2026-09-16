import { Pool } from "pg";
import type { BankQuestionListResponse } from "../data/bank-types";
import type { CatalogQuiz } from "../data/catalog-types";
import { selectorCategories, trackSelectors } from "../data/track-selectors";
import { parseExhibit } from "../quiz/exhibit/parse";
import type { Exhibit, QuizQuestion, QuizSet } from "../quiz/types/quiz-types";

const PUBLISHED_TRACKS = Object.keys(trackSelectors);
const ROUTED_CATEGORIES = selectorCategories.map((category) => category.slug);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    throw new Error("DATABASE_URL is required to build static question data");
}

const pool = new Pool({ connectionString, max: 4, allowExitOnIdle: true });

const QUESTION_FIELDS = `
    q.id,
    q.topic_id,
    q.sub_topic_id,
    q.question_type,
    q.select_count,
    q.premises,
    q.stem,
    CASE
        WHEN q.exhibit_type IS NULL THEN NULL
        ELSE jsonb_build_object('type', q.exhibit_type, 'content', q.exhibit_content)
    END AS exhibit,
    COALESCE(
        jsonb_agg(
            jsonb_build_object('id', qo.option_id, 'text', qo.text)
            ORDER BY qo.position
        ) FILTER (WHERE qo.option_id IS NOT NULL),
        '[]'::jsonb
    ) AS options
`;

const QUESTION_GROUP_BY = `
GROUP BY
    q.id,
    q.topic_id,
    q.sub_topic_id,
    q.question_type,
    q.select_count,
    q.premises,
    q.stem,
    q.exhibit_type,
    q.exhibit_content
`;

function questionFromRow(row: Record<string, unknown>): QuizQuestion {
    const question = { ...row };
    if (question.select_count === null) delete question.select_count;
    if (question.premises === null) delete question.premises;
    if (question.exhibit === null) delete question.exhibit;
    else parseExhibit(question.exhibit as Exhibit);
    return question as QuizQuestion;
}

export async function loadQuizQuestionSets(): Promise<Map<string, QuizSet>> {
    const { rows } = await pool.query(
        `SELECT qti.template_slug, qt.name, qt.track_slug, qt.kind, ${QUESTION_FIELDS}
        FROM questions q
        LEFT JOIN question_options qo ON qo.question_id = q.id
        JOIN quiz_template_items qti ON qti.question_id = q.id
        JOIN quiz_templates qt ON qt.slug = qti.template_slug
        WHERE qt.track_slug = ANY($1)
          AND qt.kind = ANY($2)
        ${QUESTION_GROUP_BY},
            qti.template_slug,
            qt.name,
            qt.track_slug,
            qt.kind,
            qti.position
        ORDER BY qti.template_slug, qti.position`,
        [PUBLISHED_TRACKS, ROUTED_CATEGORIES],
    );
    const sets = new Map<string, QuizSet>();
    for (const { template_slug, name, track_slug, kind, ...row } of rows) {
        const slug = String(template_slug);
        const set = sets.get(slug) ?? {
            name: String(name),
            track: String(track_slug),
            category: String(kind),
            questions: [],
        };
        set.questions.push(questionFromRow(row));
        sets.set(slug, set);
    }
    return sets;
}

const SAMPLE_TYPES = ["mcq-single", "mcq-multi", "multi-tf", "fill-blank"];

export async function loadSampleQuestions(n: number): Promise<QuizQuestion[]> {
    const { rows } = await pool.query(
        `SELECT ${QUESTION_FIELDS}
        FROM questions q
        LEFT JOIN question_options qo ON qo.question_id = q.id
        WHERE q.track_slug = 'ccna'
          AND q.id LIKE 'R%'
          AND q.question_type = ANY($2)
        ${QUESTION_GROUP_BY}
        ORDER BY random()
        LIMIT $1`,
        [n, SAMPLE_TYPES],
    );
    return rows.map(questionFromRow);
}

export async function loadAllQuestions(): Promise<QuizQuestion[]> {
    const { rows } = await pool.query(
        `SELECT ${QUESTION_FIELDS}
        FROM questions q
        LEFT JOIN question_options qo ON qo.question_id = q.id
        WHERE q.track_slug = ANY($1)
        ${QUESTION_GROUP_BY}
        ORDER BY q.id`,
        [PUBLISHED_TRACKS],
    );
    return rows.map(questionFromRow);
}

export async function loadBankQuestions(
    trackSlug: string,
): Promise<BankQuestionListResponse> {
    const { rows } = await pool.query(
        `SELECT q.id,
                q.topic_id,
                q.sub_topic_id,
                q.question_type,
                q.stem
        FROM questions q
        WHERE q.track_slug = $1
        ORDER BY q.id`,
        [trackSlug],
    );
    return { total: rows.length, questions: rows };
}

export async function loadCatalogQuizzes(
    trackSlug: string,
    categorySlug: string,
): Promise<CatalogQuiz[]> {
    const { rows } = await pool.query(
        `SELECT qt.slug,
                qt.name,
                qt.description,
                qt.time_limit_minutes,
                COUNT(qti.question_id)::int AS item_count
        FROM quiz_templates qt
        LEFT JOIN quiz_template_items qti ON qti.template_slug = qt.slug
        WHERE qt.track_slug = $1
          AND qt.kind = $2
        GROUP BY qt.slug, qt.name, qt.description, qt.time_limit_minutes
        ORDER BY qt.slug`,
        [trackSlug, categorySlug],
    );
    if (rows.length === 0) {
        throw new Error(`No quizzes seeded for ${trackSlug}/${categorySlug}`);
    }
    rows.sort((a, b) =>
        String(a.slug).localeCompare(String(b.slug), undefined, {
            numeric: true,
        }),
    );
    return rows.map((row) => ({
        slug: String(row.slug),
        name: row.name,
        description: row.description,
        item_count: row.item_count,
        time_limit_minutes: row.time_limit_minutes,
    }));
}

type TrackCounts = { questions: number; quizzes: number };

let trackCounts: Promise<Record<string, TrackCounts>> | undefined;

export function loadTrackCounts(): Promise<Record<string, TrackCounts>> {
    return (trackCounts ??= queryTrackCounts());
}

async function queryTrackCounts(): Promise<Record<string, TrackCounts>> {
    const { rows } = await pool.query(
        `SELECT track_slug,
                COALESCE(q.n, 0)::int AS questions,
                COALESCE(t.n, 0)::int AS quizzes
        FROM (SELECT track_slug, COUNT(*) AS n
              FROM questions
              WHERE track_slug = ANY($1)
              GROUP BY track_slug) q
        FULL JOIN (SELECT track_slug, COUNT(*) AS n
                   FROM quiz_templates
                   WHERE track_slug = ANY($1)
                     AND kind = ANY($2)
                   GROUP BY track_slug) t USING (track_slug)`,
        [PUBLISHED_TRACKS, ROUTED_CATEGORIES],
    );
    const counts: Record<string, TrackCounts> = {};
    for (const row of rows) {
        counts[String(row.track_slug)] = {
            questions: row.questions,
            quizzes: row.quizzes,
        };
    }
    for (const track of PUBLISHED_TRACKS) {
        if (!counts[track]) {
            throw new Error(
                `Track ${track} has no questions or quizzes seeded`,
            );
        }
    }
    return counts;
}
