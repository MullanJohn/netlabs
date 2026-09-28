import { useEffect, useRef, useState } from "react";
import { stemDomId } from "./questions/QuestionPrompt";
import { isAnswerComplete } from "./answer";
import type { useQuizState } from "./useQuizState";
import type { QuizQuestion } from "./types/quiz-types";

type QuizChecks = Pick<
    ReturnType<typeof useQuizState>,
    "answers" | "results" | "errors" | "checking" | "checkAnswer"
>;

export function useCheckFeedback(
    quiz: QuizChecks,
    question: QuizQuestion | undefined,
) {
    const questionId = question?.id;
    const answer = question && quiz.answers[question.id];
    const result = question && quiz.results[question.id];
    const error = question && quiz.errors[question.id];
    const checking =
        question !== undefined && quiz.checking[question.id] === true;
    const canCheck =
        question !== undefined &&
        !result &&
        !checking &&
        answer !== undefined &&
        isAnswerComplete(question, answer);
    const pendingFocus = useRef<FocusOptions | null>(null);
    const pendingAnnounce = useRef<string | null>(null);
    const [liveMessage, setLiveMessage] = useState("");

    useEffect(() => setLiveMessage(""), [questionId]);

    useEffect(() => {
        if (pendingAnnounce.current && pendingAnnounce.current !== questionId) {
            pendingAnnounce.current = null;
        }
        if (pendingAnnounce.current !== null && (result || error)) {
            pendingAnnounce.current = null;
            setLiveMessage(
                result ? (result.isCorrect ? "Correct" : "Incorrect") : "",
            );
        }
        if (pendingFocus.current && questionId) {
            const focusOptions = pendingFocus.current;
            pendingFocus.current = null;
            document.getElementById(stemDomId(questionId))?.focus(focusOptions);
        }
    }, [questionId, result, error]);

    function check() {
        if (!question || !canCheck) return;
        pendingFocus.current = { preventScroll: true };
        pendingAnnounce.current = question.id;
        quiz.checkAnswer(question);
    }

    function armNavigate() {
        pendingFocus.current = { preventScroll: false };
    }

    return {
        answer,
        result,
        error,
        checking,
        canCheck,
        liveMessage,
        check,
        armNavigate,
    };
}
