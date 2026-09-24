import { useEffect, useState } from "react";
import QuizSession from "./session/QuizSession";
import QuizStatus from "./QuizStatus";
import PracticeQuestionPage from "./practice/PracticeQuestionPage";
import { fetchQuizSet } from "../data/quiz-client";
import { loadError, type LoadError } from "../data/api-client";
import type { QuizSet } from "./types/quiz-types";

const QuizAttemptPage = () => {
    const slug = readParam("quiz");

    if (slug) return <QuizLoader slug={slug} />;
    if (readParam("question")) return <PracticeQuestionPage />;
    return <QuizStatus message="No quiz specified." />;
};

const QuizLoader = ({ slug }: { slug: string }) => {
    const [set, setSet] = useState<QuizSet | null>(null);
    const [error, setError] = useState<LoadError | null>(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setError(null);
        setSet(null);

        fetchQuizSet(slug, controller.signal)
            .then(setSet)
            .catch((err: unknown) => {
                if (controller.signal.aborted) return;
                setError(
                    loadError(
                        err,
                        "Quiz not found.",
                        "Something went wrong loading this quiz.",
                    ),
                );
            });

        return () => controller.abort();
    }, [slug, attempt]);

    if (error)
        return (
            <QuizStatus
                error={error}
                onRetry={() => setAttempt((count) => count + 1)}
            />
        );
    if (!set) return <QuizStatus message="Loading quiz…" />;

    return <QuizSession quizId={slug} set={set} />;
};

function readParam(name: string): string | null {
    return new URLSearchParams(window.location.search).get(name) || null;
}

export default QuizAttemptPage;
