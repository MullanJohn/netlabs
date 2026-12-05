import { useCallback, useMemo, useState } from "react";
import { useQuizState } from "../useQuizState";
import { hasSelection } from "../answer";
import type {
    QuizAnswer,
    QuizAnswers,
    QuizQuestion,
    SubmissionResult,
} from "../types/quiz-types";

export type QuizSessionApi = {
    questions: QuizQuestion[];
    total: number;
    currentIndex: number;
    currentQuestion: QuizQuestion;
    answers: QuizAnswers;
    results: Record<string, SubmissionResult>;
    errors: Record<string, string | undefined>;
    checking: Partial<Record<string, true>>;
    selectedCount: number;
    answeredKey: string;
    resetKey: number;
    goTo: (index: number) => void;
    setAnswer: (questionId: string, answer: QuizAnswer) => void;
    checkAnswer: (question: QuizQuestion) => void;
    resetQuiz: () => void;
};

export function useQuizSession(
    quizId: string,
    questions: QuizQuestion[],
): QuizSessionApi {
    const {
        answers,
        results,
        checking,
        errors,
        currentIndex: storedIndex,
        setAnswer,
        goTo,
        checkAnswer,
        reset,
    } = useQuizState(quizId);
    const [resetKey, setResetKey] = useState(0);

    const total = questions.length;
    const currentIndex = Math.min(storedIndex, total - 1);
    const currentQuestion = questions[currentIndex];

    const { selectedCount, answeredKey } = useMemo(() => {
        const flags = questions.map((question) =>
            hasSelection(answers[question.id]),
        );
        return {
            selectedCount: flags.filter(Boolean).length,
            answeredKey: flags.map((flag) => (flag ? "1" : "0")).join(""),
        };
    }, [questions, answers]);

    const resetQuiz = useCallback(() => {
        reset();
        setResetKey((key) => key + 1);
    }, [reset]);

    return {
        questions,
        total,
        currentIndex,
        currentQuestion,
        answers,
        results,
        errors,
        checking,
        selectedCount,
        answeredKey,
        resetKey,
        goTo,
        setAnswer,
        checkAnswer,
        resetQuiz,
    };
}
