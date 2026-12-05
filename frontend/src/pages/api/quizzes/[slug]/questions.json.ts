import type { APIRoute } from "astro";
import { loadQuizQuestionSets } from "../../../../build/db";
import type { QuizSet } from "../../../../quiz/types/quiz-types";

type Props = { set: QuizSet };

export async function getStaticPaths() {
    const sets = await loadQuizQuestionSets();
    return [...sets].map(([slug, set]) => ({
        params: { slug },
        props: { set } satisfies Props,
    }));
}

export const GET: APIRoute<Props> = ({ props }) => Response.json(props.set);
