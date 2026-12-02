import { useEffect, useState } from "react";
import { useQuizState } from "../useQuizState";
import { useCheckFeedback } from "../useCheckFeedback";
import { useKeyboardShortcuts } from "../session/useKeyboardShortcuts";
import { BasicQuestionView, BasicResultView } from "../BasicFormats";
import CheckButton from "../CheckButton";
import type { BasicQuestion } from "../types/quiz-types";

const SAMPLE_COUNT = 3;

function sampleQuestions(
    pool: readonly BasicQuestion[],
    count: number,
): BasicQuestion[] {
    const picked = [...pool];
    for (let i = picked.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked.slice(0, count);
}

type Props = {
    pool: BasicQuestion[];
};

const SampleQuiz = ({ pool }: Props) => {
    const [index, setIndex] = useState(0);
    const [questions, setQuestions] = useState(() =>
        pool.slice(0, SAMPLE_COUNT),
    );
    const quiz = useQuizState(null);

    useEffect(() => {
        setQuestions((current) => [
            current[0],
            ...sampleQuestions(
                pool.filter((entry) => entry.id !== current[0].id),
                SAMPLE_COUNT - 1,
            ),
        ]);
    }, [pool]);

    const question = index < questions.length ? questions[index] : undefined;
    const feedback = useCheckFeedback(quiz, question);
    const { answer, result, error, checking, canCheck, check } = feedback;

    useKeyboardShortcuts({ Enter: check });

    if (!question) {
        const score = questions.filter(
            (entry) => quiz.results[entry.id]?.isCorrect,
        ).length;

        return (
            <div className="sample-quiz">
                <p className="sample-score">
                    You got <b>{score} / {questions.length}</b> correct.
                </p>
                <div className="sample-foot">
                    <div className="spacer" />
                    <button
                        className="btn"
                        type="button"
                        onClick={() => {
                            quiz.reset();
                            setIndex(0);
                            setQuestions(sampleQuestions(pool, SAMPLE_COUNT));
                        }}
                    >
                        Try another {questions.length}
                    </button>
                    <a className="btn primary" href="/ccna/">
                        Browse the full bank →
                    </a>
                </div>
            </div>
        );
    }

    const isLast = index === questions.length - 1;

    return (
        <div className="sample-quiz">
            <p className="visually-hidden" role="status">
                {feedback.liveMessage}
            </p>
            {result && answer ? (
                <BasicResultView
                    question={question}
                    answer={answer}
                    result={result}
                />
            ) : (
                <BasicQuestionView
                    question={question}
                    answer={answer}
                    onAnswer={(next) => quiz.setAnswer(question.id, next)}
                    onCheck={check}
                />
            )}

            {error && (
                <p className="check-error" role="alert">
                    {error}
                </p>
            )}

            <div className="sample-foot">
                <span className="progress">
                    {index + 1} / {questions.length}
                </span>
                <div className="spacer" />
                {result ? (
                    <button
                        className="btn primary"
                        type="button"
                        onClick={() => setIndex(index + 1)}
                    >
                        {isLast ? "Show score →" : "Next →"}
                    </button>
                ) : (
                    <CheckButton
                        hasResult={false}
                        checking={checking}
                        disabled={!canCheck}
                        onClick={check}
                    />
                )}
            </div>
        </div>
    );
};

export default SampleQuiz;
