import type { QuizSessionApi } from "./useQuizSession";
import QuestionRenderer from "../QuestionRenderer";
import AnswerResultRenderer from "../AnswerResultRenderer";
import CheckButton from "../CheckButton";
import { canCheckAnswer } from "../answer";
import { slugLabel } from "./labels";
import type { QuizSet } from "../types/quiz-types";

type Props = {
    session: QuizSessionApi;
    set: QuizSet;
    liveMessage: string;
    onNavigate: (index: number) => void;
    onCheck: () => void;
};

const EditorPane = ({
    session,
    set,
    liveMessage,
    onNavigate,
    onCheck,
}: Props) => {
    const {
        currentQuestion,
        currentIndex,
        total,
        answers,
        results,
        checkingId,
        errors,
        setAnswer,
    } = session;

    if (!currentQuestion) return null;

    const answer = answers[currentQuestion.id];
    const result = results[currentQuestion.id];
    const checking = checkingId === currentQuestion.id;
    const error = errors[currentQuestion.id];
    const canCheck = canCheckAnswer(
        currentQuestion,
        answer,
        result,
        checkingId !== null,
    );

    return (
        <section className="pane editor">
            <p className="visually-hidden" role="status">
                {liveMessage}
            </p>
            <div className="top-bar">
                <nav className="breadcrumb" aria-label="Breadcrumb">
                    <ol>
                        <li>
                            <a href={`/${set.track}/`}>
                                {slugLabel(set.track)}
                            </a>
                        </li>
                        <li>
                            <a href={`/${set.track}/${set.category}/`}>
                                {slugLabel(set.category)}
                            </a>
                        </li>
                        <li>
                            <span className="crumb-trunc">{set.name}</span>
                        </li>
                        <li>
                            <b aria-current="page">{currentQuestion.id}</b>
                        </li>
                    </ol>
                </nav>
            </div>

            <div className="editor-body">
                {result && answer ? (
                    <AnswerResultRenderer
                        question={currentQuestion}
                        submittedAnswer={answer}
                        result={result}
                    />
                ) : (
                    <QuestionRenderer
                        question={currentQuestion}
                        answer={answer}
                        onAnswer={(next) => setAnswer(currentQuestion.id, next)}
                        onCheck={onCheck}
                    />
                )}

                {error && (
                    <p className="check-error" role="alert">
                        {error}
                    </p>
                )}
            </div>

            <div className="qfoot">
                <div className="spacer" />
                <nav className="nav-btns" aria-label="Question navigation">
                    <button
                        className="btn"
                        type="button"
                        onClick={() => onNavigate(currentIndex - 1)}
                        disabled={currentIndex === 0}
                        aria-keyshortcuts="ArrowLeft"
                    >
                        <span className="kbd" aria-hidden="true">
                            ←
                        </span>
                        Prev
                    </button>
                    <CheckButton
                        hasResult={result !== undefined}
                        checking={checking}
                        disabled={!canCheck}
                        onClick={onCheck}
                    />
                    <button
                        className="btn"
                        type="button"
                        onClick={() => onNavigate(currentIndex + 1)}
                        disabled={currentIndex === total - 1}
                        aria-keyshortcuts="ArrowRight"
                    >
                        Next
                        <span className="kbd" aria-hidden="true">
                            →
                        </span>
                    </button>
                </nav>
            </div>
        </section>
    );
};

export default EditorPane;
