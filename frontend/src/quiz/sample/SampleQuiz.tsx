import { useEffect, useState } from "react";
import { canCheckAnswer } from "../answer";
import { useQuizState } from "../useQuizState";
import { useCheckFeedback } from "../useCheckFeedback";
import { useKeyboardShortcuts } from "../session/useKeyboardShortcuts";
import { BasicQuestionView, BasicResultView } from "../BasicFormats";
import CheckButton from "../CheckButton";
import type { QuizQuestion } from "../types/quiz-types";

function sampleQuestions(
    pool: readonly QuizQuestion[],
    count: number,
): QuizQuestion[] {
    const picked = [...pool];
    for (let i = picked.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked.slice(0, count);
}

type Props = {
    pool: QuizQuestion[];
    count?: number;
};

const SampleQuiz = ({ pool, count = 3 }: Props) => {
    const [index, setIndex] = useState(0);
    const [questions, setQuestions] = useState(() => pool.slice(0, count));
    const quiz = useQuizState(null);

    useEffect(() => {
        setQuestions((current) =>
            current.length === 0
                ? current
                : [
                      current[0],
                      ...sampleQuestions(
                          pool.filter((entry) => entry.id !== current[0].id),
                          count - 1,
                      ),
                  ],
        );
    }, [pool, count]);

    const question =
        index < questions.length ? questions[index] : undefined;
    const answer = question ? quiz.answers[question.id] : undefined;
    const result = question ? quiz.results[question.id] : undefined;
    const error = question ? quiz.errors[question.id] : undefined;
    const feedback = useCheckFeedback(question?.id, result, error);
    const checking = question !== undefined && quiz.checkingId === question.id;
    const canCheck =
        question !== undefined &&
        canCheckAnswer(question, answer, result, quiz.checkingId !== null);

    function check() {
        if (!question || !canCheck) return;
        feedback.armCheck(question.id);
        quiz.checkAnswer(question);
    }

    useKeyboardShortcuts({ Enter: check });

    if (questions.length === 0) {
        return (
            <div className="sample-quiz">
                <p className="sample-status" role="status">
                    The sample is unavailable right now — the question bank
                    lives at <a href="/ccna/">/ccna</a>.
                </p>
            </div>
        );
    }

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
                            setQuestions(sampleQuestions(pool, count));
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
