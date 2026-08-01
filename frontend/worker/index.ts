import { neon } from "@neondatabase/serverless";
import {
    HttpError,
    gradeSubmission,
    parseAnswerRequest,
} from "./grading";

export interface Env {
    DATABASE_URL: string;
    ASSETS: Fetcher;
}

type Trace = { dbMs: number };

const json = (data: unknown, status = 200) =>
    Response.json(data, {
        status,
        headers: { "Cache-Control": "no-store" },
    });
const error = (detail: string, status: number) => json({ detail }, status);

async function gradeQuestion(
    request: Request,
    query: Promise<Record<string, unknown>[]>,
    notFound: string,
    trace: Trace,
): Promise<Response> {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return error("Invalid answer payload", 400);
    }
    const submission = parseAnswerRequest(body);
    const queriedAt = Date.now();
    const rows = await query;
    trace.dbMs = Date.now() - queriedAt;
    const row = rows[0];
    if (!row) return error(notFound, 404);
    if (submission.type !== row.question_type) {
        return error("Answer type does not match question type", 400);
    }
    const result = gradeSubmission(
        submission,
        row.answer,
        String(row.rationale),
    );
    return json(result);
}

export default {
    async fetch(request, env): Promise<Response> {
        const startedAt = Date.now();
        try {
            const url = new URL(request.url);
            let segments: string[];
            try {
                segments = url.pathname
                    .split("/")
                    .filter(Boolean)
                    .map(decodeURIComponent);
            } catch {
                return env.ASSETS.fetch(request);
            }
            const [first, second, third, fourth, fifth] = segments;

            if (request.method === "POST") {
                const sql = neon(env.DATABASE_URL);
                const trace: Trace = { dbMs: 0 };
                let response: Response | null = null;

                try {
                    if (
                        segments.length === 5 &&
                        first === "quizzes" &&
                        third === "questions" &&
                        fifth === "answer"
                    ) {
                        response = await gradeQuestion(
                            request,
                            sql`
                                SELECT q.question_type, q.answer, q.rationale
                                FROM questions q
                                JOIN quiz_template_items qti ON qti.question_id = q.id
                                WHERE q.id = ${fourth}
                                  AND qti.template_slug = ${second}
                            `,
                            "Question not found in quiz",
                            trace,
                        );
                    } else if (
                        segments.length === 3 &&
                        first === "questions" &&
                        third === "answer"
                    ) {
                        response = await gradeQuestion(
                            request,
                            sql`
                                SELECT q.question_type, q.answer, q.rationale
                                FROM questions q
                                WHERE q.id = ${second}
                            `,
                            "Question not found",
                            trace,
                        );
                    }
                } catch (err) {
                    if (!(err instanceof HttpError)) throw err;
                    response = error(err.detail, err.status);
                }

                if (response) {
                    const totalMs = Date.now() - startedAt;
                    response.headers.set(
                        "Server-Timing",
                        `db;dur=${trace.dbMs}, total;dur=${totalMs}`,
                    );
                    console.log(
                        JSON.stringify({
                            route: "grade",
                            colo: request.cf?.colo,
                            status: response.status,
                            dbMs: trace.dbMs,
                            totalMs,
                        }),
                    );
                    return response;
                }
            }

            return env.ASSETS.fetch(request);
        } catch (err) {
            console.error(err);
            return error("Internal server error", 500);
        }
    },
} satisfies ExportedHandler<Env>;
