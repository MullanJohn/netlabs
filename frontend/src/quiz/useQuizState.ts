import { useCallback, useEffect, useReducer, useRef } from "react";
import {
    type QuizAnswer,
    type QuizAnswers,
    type QuizQuestion,
    type SubmissionResult,
} from "./types/quiz-types";
import { submitAnswer, toAnswerRequest } from "../data/quiz-client";
import { transportErrorMessage } from "../data/api-client";

type QuizState = {
    answers: QuizAnswers;
    results: Record<string, SubmissionResult>;
    checking: Partial<Record<string, true>>;
    errors: Record<string, string | undefined>;
    currentIndex: number;
};

type QuizAction =
    | { kind: "set-answer"; questionId: string; answer: QuizAnswer }
    | { kind: "check-start"; questionId: string }
    | { kind: "check-success"; questionId: string; result: SubmissionResult }
    | { kind: "check-error"; questionId: string; message: string }
    | { kind: "go-to"; index: number }
    | { kind: "reset" };

const initialState: QuizState = {
    answers: {},
    results: {},
    checking: {},
    errors: {},
    currentIndex: 0,
};

function reducer(state: QuizState, action: QuizAction): QuizState {
    switch (action.kind) {
        case "set-answer": {
            if (state.checking[action.questionId]) return state;
            const cleared = without(state, action.questionId);
            return {
                ...cleared,
                answers: {
                    ...cleared.answers,
                    [action.questionId]: action.answer,
                },
            };
        }
        case "go-to":
            return { ...state, currentIndex: action.index };
        case "reset":
            return initialState;
        case "check-start":
            return {
                ...state,
                checking: { ...state.checking, [action.questionId]: true },
                errors: { ...state.errors, [action.questionId]: undefined },
            };
        case "check-success":
            if (!state.checking[action.questionId]) return state;
            return {
                ...state,
                checking: settled(state, action.questionId),
                results: {
                    ...state.results,
                    [action.questionId]: action.result,
                },
                errors: { ...state.errors, [action.questionId]: undefined },
            };
        case "check-error":
            if (!state.checking[action.questionId]) return state;
            return {
                ...state,
                checking: settled(state, action.questionId),
                errors: {
                    ...state.errors,
                    [action.questionId]: action.message,
                },
            };
        default: {
            const _exhaustive: never = action;
            void _exhaustive;
            return state;
        }
    }
}

function without(state: QuizState, questionId: string): QuizState {
    const answers = { ...state.answers };
    const results = { ...state.results };
    const errors = { ...state.errors };
    delete answers[questionId];
    delete results[questionId];
    delete errors[questionId];
    return { ...state, answers, results, errors };
}

function settled(state: QuizState, questionId: string) {
    const checking = { ...state.checking };
    delete checking[questionId];
    return checking;
}

function storageKey(quizSlug: string): string {
    return `netlabs:quiz:${quizSlug}`;
}

function restoreState(quizSlug: string | null): QuizState {
    if (quizSlug === null) return initialState;
    try {
        const raw = sessionStorage.getItem(storageKey(quizSlug));
        if (raw) return { ...initialState, ...JSON.parse(raw) };
    } catch {}
    return initialState;
}

export function useQuizState(quizSlug: string | null) {
    const [state, dispatch] = useReducer(reducer, quizSlug, restoreState);
    const answersRef = useRef(state.answers);
    answersRef.current = state.answers;
    const inFlightRef = useRef(new Map<string, AbortController>());

    useEffect(() => {
        if (quizSlug === null) return;
        try {
            sessionStorage.setItem(
                storageKey(quizSlug),
                JSON.stringify({
                    answers: state.answers,
                    results: state.results,
                    currentIndex: state.currentIndex,
                }),
            );
        } catch {}
    }, [quizSlug, state.answers, state.results, state.currentIndex]);

    const setAnswer = useCallback(
        (questionId: string, answer: QuizAnswer) =>
            dispatch({ kind: "set-answer", questionId, answer }),
        [],
    );

    const goTo = useCallback(
        (index: number) => dispatch({ kind: "go-to", index }),
        [],
    );

    const reset = useCallback(() => {
        for (const controller of inFlightRef.current.values()) {
            controller.abort();
        }
        inFlightRef.current.clear();
        dispatch({ kind: "reset" });
    }, []);

    const checkAnswer = useCallback(
        (question: QuizQuestion) => {
            const questionId = question.id;
            if (inFlightRef.current.has(questionId)) return;
            const request = toAnswerRequest(answersRef.current[questionId]);

            const controller = new AbortController();
            inFlightRef.current.set(questionId, controller);
            dispatch({ kind: "check-start", questionId });
            submitAnswer(quizSlug, questionId, request, controller.signal)
                .then((result) =>
                    dispatch({ kind: "check-success", questionId, result }),
                )
                .catch((error) =>
                    dispatch({
                        kind: "check-error",
                        questionId,
                        message:
                            transportErrorMessage(error) ??
                            "Couldn't check your answer. Please try again.",
                    }),
                )
                .finally(() => {
                    if (inFlightRef.current.get(questionId) === controller) {
                        inFlightRef.current.delete(questionId);
                    }
                });
        },
        [quizSlug],
    );

    return {
        answers: state.answers,
        results: state.results,
        checking: state.checking,
        errors: state.errors,
        currentIndex: state.currentIndex,
        setAnswer,
        goTo,
        reset,
        checkAnswer,
    };
}
