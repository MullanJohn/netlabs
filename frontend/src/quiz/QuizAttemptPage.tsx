import { useEffect, useState } from "react";
import QuizSession from "./session/QuizSession";
import QuizStatus from "./QuizStatus";
import PracticeQuestionPage from "./practice/PracticeQuestionPage";
import { fetchQuizSet } from "../data/quiz-client";
import { loadErrorMessage } from "../data/api-client";
import type { QuizSet } from "./types/quiz-types";

const QuizAttemptPage = () => {
    const slug = readParam("quiz");
    const questionId = slug ? null : readParam("question");

    if (slug) return <QuizLoader slug={slug} />;
    if (questionId) return <PracticeQuestionPage questionId={questionId} />;
    return <QuizStatus message="No quiz specified." />;
};

const QuizLoader = ({ slug }: { slug: string }) => {
    const [set, setSet] = useState<QuizSet | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setError(null);
        setSet(null);

        fetchQuizSet(slug, controller.signal)
            .then(setSet)
            .catch((err: unknown) => {
                if (controller.signal.aborted) return; // unmounted / slug changed
                setError(
                    loadErrorMessage(
                        err,
                        "Quiz not found.",
                        "Something went wrong loading this quiz.",
                    ),
                );
            });

        return () => controller.abort();
    }, [slug]);

    if (error) return <QuizStatus message={error} />;
    if (!set) return <QuizStatus message="Loading quiz…" />;
    if (set.questions.length === 0)
        return <QuizStatus message="Quiz not found." />;

    return <QuizSession quizId={slug} set={set} />;
};

function readParam(name: string): string | null {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get(name) || null;
}

export default QuizAttemptPage;
