import type { Ref } from "react";
import type { QuizItemStatus, QuizSummary } from "./quiz-summary";
import { questionTypeLabel } from "./labels";

const STATUS_CLASS: Record<QuizItemStatus, string> = {
    correct: "ok",
    incorrect: "err",
    unchecked: "skip",
};

const STATUS_MARK: Record<QuizItemStatus, string> = {
    correct: "✓",
    incorrect: "✗",
    unchecked: "–",
};

type Props = {
    summary: QuizSummary;
    titleId: string;
    headingRef: Ref<HTMLHeadingElement>;
    onRestart: () => void;
    onDismiss: () => void;
};

const SummaryPhase = ({
    summary,
    titleId,
    headingRef,
    onRestart,
    onDismiss,
}: Props) => (
    <>
        <div className="modal-head">
            <div className="label">quiz complete</div>
            <h2 id={titleId} ref={headingRef} tabIndex={-1}>
                {summary.correct} / {summary.total} correct
            </h2>
            <p>
                Heads up: progress clears when this tab closes. Screenshot this
                if you want to keep it.
            </p>
        </div>
        <div
            className="modal-body"
            tabIndex={0}
            role="group"
            aria-label="Quiz results"
        >
            <div className="modal-score">
                <div className="cell">
                    <div className="lab">right</div>
                    <div className="val ok">{summary.correct}</div>
                </div>
                <div className="cell">
                    <div className="lab">wrong</div>
                    <div className={summary.incorrect ? "val err" : "val"}>
                        {summary.incorrect}
                    </div>
                </div>
                <div className="cell">
                    <div className="lab">unchecked</div>
                    <div className="val">{summary.unchecked.length}</div>
                </div>
            </div>
            <ul className="modal-breakdown" role="list">
                {summary.items.map(({ question, status }) => (
                    <li
                        key={question.id}
                        className={`row ${STATUS_CLASS[status]}`}
                    >
                        <span className="n">{question.id}</span>
                        <span>{questionTypeLabel(question.question_type)}</span>
                        <span className="ic">
                            <span aria-hidden="true">
                                {STATUS_MARK[status]}{" "}
                            </span>
                            {status}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
        <div className="modal-foot">
            <span className="hint">esc to dismiss</span>
            <span className="spacer" />
            <button type="button" className="btn" onClick={onRestart}>
                Restart quiz
            </button>
            <button type="button" className="btn primary" onClick={onDismiss}>
                Review answers
            </button>
        </div>
    </>
);

export default SummaryPhase;
