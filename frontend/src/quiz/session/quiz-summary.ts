import type { QuizQuestion, SubmissionResult } from "../types/quiz-types";

export type QuizItemStatus = "correct" | "incorrect" | "unchecked";

export type QuizItem = {
    question: QuizQuestion;
    index: number;
    status: QuizItemStatus;
};

export type QuizSummary = {
    total: number;
    correct: number;
    incorrect: number;
    allChecked: boolean;
    items: QuizItem[];
    unchecked: QuizItem[];
};

export function resultStatus(
    result: SubmissionResult | undefined,
): QuizItemStatus {
    if (!result) return "unchecked";
    return result.isCorrect ? "correct" : "incorrect";
}

export function buildQuizSummary(
    questions: QuizQuestion[],
    results: Record<string, SubmissionResult>,
): QuizSummary {
    const items: QuizItem[] = questions.map((question, index) => ({
        question,
        index,
        status: resultStatus(results[question.id]),
    }));

    const correct = items.filter((item) => item.status === "correct").length;
    const incorrect = items.filter(
        (item) => item.status === "incorrect",
    ).length;
    const unchecked = items.filter((item) => item.status === "unchecked");
    const total = questions.length;

    return {
        total,
        correct,
        incorrect,
        allChecked: total > 0 && unchecked.length === 0,
        items,
        unchecked,
    };
}
