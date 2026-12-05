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

const PASS_TARGET = 80;
const WARN_FLOOR = 65;

type Props = {
    summary: QuizSummary;
    titleId: string;
    headingRef: Ref<HTMLHeadingElement>;
    onRestart: () => void;
    onReview: () => void;
};

const SummaryPhase = ({
    summary,
    titleId,
    headingRef,
    onRestart,
    onReview,
}: Props) => {
    const pct = Math.floor((summary.correct * 100) / summary.total);
    const tier = pct >= PASS_TARGET ? "ok" : pct >= WARN_FLOOR ? "warn" : "err";
    const gap = Math.abs(pct - PASS_TARGET);
    const pts = `${gap} ${gap === 1 ? "pt" : "pts"}`;
    const [lead, rest] =
        pct > PASS_TARGET
            ? ["Above target", ` by ${pts} (target ${PASS_TARGET}%).`]
            : pct === PASS_TARGET
              ? ["On target", ` at ${PASS_TARGET}%.`]
              : pct >= WARN_FLOOR
                ? ["Not yet", `: ${pts} below the ${PASS_TARGET}% target.`]
                : ["Below target", ` by ${pts} (target ${PASS_TARGET}%).`];

    return (
        <>
            <div className="modal-head">
                <div className={`label ${tier}`}>quiz complete</div>
                <h2 id={titleId} ref={headingRef} tabIndex={-1}>
                    <span className="pct">{pct}%</span>
                    <span className="visually-hidden">, </span>
                    <span className="frac">
                        {summary.correct} / {summary.total} correct
                    </span>
                </h2>
                <p className="score-verdict">
                    <b className={tier}>{lead}</b>
                    {rest}
                </p>
                <div className="score-bar" aria-hidden="true">
                    <div className="score-track">
                        <div
                            className={`fill ${tier}`}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                    <div className="tick" style={{ left: `${PASS_TARGET}%` }} />
                    <div
                        className="tick-lab"
                        style={{ left: `${PASS_TARGET}%` }}
                    >
                        target {PASS_TARGET}%
                    </div>
                </div>
                <p>
                    Heads up: progress clears when this tab closes. Screenshot
                    this if you want to keep it.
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
                            <span>
                                {questionTypeLabel(question.question_type)}
                            </span>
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
                <button
                    type="button"
                    className="btn primary"
                    onClick={onReview}
                >
                    {summary.incorrect > 0
                        ? `Review ${summary.incorrect} incorrect`
                        : "Review answers"}
                </button>
            </div>
        </>
    );
};

export default SummaryPhase;
