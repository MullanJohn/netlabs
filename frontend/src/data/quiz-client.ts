import { apiFetch, staticFetch } from "./api-client";
import { slotId } from "../quiz/answer";
import type {
    AnswerRequest,
    QuizAnswer,
    QuizQuestion,
    QuizSet,
    SubmissionResult,
} from "../quiz/types/quiz-types";

export function fetchQuizSet(quizSlug: string, signal?: AbortSignal) {
    return staticFetch<QuizSet>(
        `/api/quizzes/${encodeURIComponent(quizSlug)}/questions.json`,
        signal,
    );
}

export function fetchQuestion(questionId: string) {
    return staticFetch<QuizQuestion>(
        `/api/questions/${encodeURIComponent(questionId)}.json`,
    );
}

export function submitAnswer(
    quizSlug: string | null,
    questionId: string,
    request: AnswerRequest,
    signal?: AbortSignal,
) {
    const path = quizSlug
        ? `/quizzes/${encodeURIComponent(quizSlug)}/questions/${encodeURIComponent(questionId)}/answer`
        : `/questions/${encodeURIComponent(questionId)}/answer`;
    return apiFetch<SubmissionResult>(path, {
        method: "POST",
        body: request,
        signal,
    });
}

function incomplete(answer: QuizAnswer): Error {
    return new Error(`Incomplete ${answer.type} answer`);
}

export function toAnswerRequest(answer: QuizAnswer): AnswerRequest {
    switch (answer.type) {
        case "mcq-single":
            if (answer.optionId === null) throw incomplete(answer);
            return { type: "mcq-single", answer: answer.optionId };
        case "mcq-multi":
            return { type: "mcq-multi", answer: answer.optionIds };
        case "drag-order": {
            const order: string[] = [];
            for (let i = 0; i < Object.keys(answer.pairs).length; i++) {
                const optionId = answer.pairs[slotId(i)];
                if (optionId === undefined) throw incomplete(answer);
                order.push(optionId);
            }
            return { type: "drag-order", answer: order };
        }
        case "matching": {
            const answerMap: Record<string, string> = {};
            for (const [premiseId, optionId] of Object.entries(answer.pairs)) {
                if (optionId !== undefined) answerMap[premiseId] = optionId;
            }
            return { type: "matching", answer: answerMap };
        }
        case "multi-tf":
            return {
                type: "multi-tf",
                answer: Object.entries(answer.verdicts)
                    .filter(([, value]) => value === true)
                    .map(([optionId]) => optionId),
            };
        case "fill-blank": {
            const text = answer.text.trim();
            if (text === "") throw incomplete(answer);
            return { type: "fill-blank", answer: text };
        }
        default: {
            const _exhaustive: never = answer;
            return _exhaustive;
        }
    }
}
