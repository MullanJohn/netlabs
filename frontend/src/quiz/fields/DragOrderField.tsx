import {
    DragDropProvider,
    DragOverlay,
    PointerSensor,
    useDraggable,
    useDroppable,
} from "@dnd-kit/react";
import { Accessibility, defaultPreset } from "@dnd-kit/dom";
import { useState, type ReactNode } from "react";
import type { DragOrderQuestion, SubmissionResult } from "../types/quiz-types";
import { slotId } from "../answer";
import QuestionPrompt, {
    stemDomId,
    subDomId,
} from "../questions/QuestionPrompt";
import Verdict from "../results/Verdict";

const DRAG_HINT =
    "Drag each item into the correct position, or set positions with the menus below the list.";

const BANK_ID = "options";
const SENSORS = [PointerSensor];
const PLUGINS = defaultPreset.plugins.filter(
    (plugin) => plugin !== Accessibility,
);

const altOpenIds = new Set<string>();

type Pairs = Partial<Record<string, string>>;
type GradedResult = Extract<SubmissionResult, { type: "drag-order" }>;

type Base = { question: DragOrderQuestion; pairs: Pairs };
type Props =
    | (Base & { mode: "attempt"; onSelect: (pairs: Pairs) => void })
    | (Base & { mode: "graded"; result: GradedResult });

const DragOrderField = (props: Props) => {
    const { question, pairs } = props;
    const isGraded = props.mode === "graded";
    const [altOpen, setAltOpen] = useState(() => altOpenIds.has(question.id));
    const [altStatus, setAltStatus] = useState("");
    const toggleAlt = () => {
        if (altOpen) altOpenIds.delete(question.id);
        else altOpenIds.add(question.id);
        setAltOpen(!altOpen);
    };
    const optionText = (id: string | undefined) =>
        question.options.find((option) => option.id === id)?.text ?? "—";
    const posLabel = (slot: string) =>
        `position ${question.options.findIndex((_, index) => slotId(index) === slot) + 1}`;
    const slotOf = (optionId: string) =>
        Object.keys(pairs).find((slot) => pairs[slot] === optionId);

    const applyDrop = (optionId: string, targetId: string) => {
        if (props.mode !== "attempt") return;

        const sourceSlot = slotOf(optionId);
        const next: Pairs = Object.fromEntries(
            Object.entries(pairs).filter(([, value]) => value !== optionId),
        );
        let message = null;

        if (targetId === BANK_ID) {
            if (sourceSlot) {
                message = `${optionText(optionId)} returned to items`;
            }
        } else {
            const displaced = next[targetId];
            next[targetId] = optionId;
            message = `${optionText(optionId)} placed at ${posLabel(targetId)}`;

            if (displaced && sourceSlot) {
                next[sourceSlot] = displaced;
                message += `, ${optionText(displaced)} moved to ${posLabel(sourceSlot)}`;
            } else if (displaced) {
                message += `, ${optionText(displaced)} returned to items`;
            }
        }

        if (message) {
            const total = question.options.length;
            const placed = Object.keys(next).length;
            setAltStatus(
                `${message}. ${placed === total ? "all placed" : `${total - placed} of ${total} to place`}.`,
            );
        }

        props.onSelect(next);
    };

    const menuFallback = (
        <div className="q-alt">
            <p className="visually-hidden" role="status">
                {altStatus}
            </p>
            <button
                type="button"
                className="q-alt-toggle"
                aria-expanded={altOpen}
                aria-controls={`q-alt-${question.id}`}
                onClick={toggleAlt}
            >
                <span className="caret" aria-hidden="true">
                    ▸
                </span>{" "}
                Set positions without dragging
            </button>
            <div
                id={`q-alt-${question.id}`}
                className={altOpen ? "q-alt-body open" : "q-alt-body"}
            >
                <div className="q-alt-inner">
                    <div
                        className="q-match"
                        role="group"
                        aria-labelledby={stemDomId(question.id)}
                        aria-describedby={subDomId(question.id)}
                    >
                        {question.options.map((_, index) => {
                            const boxId = slotId(index);
                            const placed = pairs[boxId];
                            const premiseId = `q-alt-pos-${question.id}-${index}`;

                            return (
                                <div key={boxId} className="q-match-row">
                                    <span id={premiseId} className="premise">
                                        Position {index + 1}
                                    </span>
                                    <select
                                        className="q-match-value"
                                        data-empty={placed ? undefined : "true"}
                                        value={placed ?? ""}
                                        aria-labelledby={premiseId}
                                        aria-disabled={isGraded || undefined}
                                        tabIndex={isGraded ? -1 : undefined}
                                        onChange={(event) => {
                                            const optionId = event.target.value;

                                            if (optionId) {
                                                applyDrop(optionId, boxId);
                                            } else if (placed) {
                                                applyDrop(placed, BANK_ID);
                                            }
                                        }}
                                    >
                                        <option value="">not placed</option>
                                        {question.options.map((option) => {
                                            const at = slotOf(option.id);
                                            const elsewhere =
                                                at !== undefined &&
                                                at !== boxId;

                                            return (
                                                <option
                                                    key={option.id}
                                                    value={option.id}
                                                    disabled={elsewhere}
                                                >
                                                    {elsewhere
                                                        ? `${option.text} (${posLabel(at)})`
                                                        : option.text}
                                                </option>
                                            );
                                        })}
                                    </select>
                                    <span
                                        className="q-match-mark"
                                        aria-hidden="true"
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );

    const remaining = question.options.length - Object.keys(pairs).length;

    const bankContent = (
        <>
            <div className="q-dnd-bank-head">
                <span>Items</span>
                <span className="remaining">
                    {remaining === 0
                        ? "all placed"
                        : `${remaining} of ${question.options.length} to place`}
                </span>
            </div>
            {question.options.map((option) => {
                const away = slotOf(option.id) !== undefined;

                return (
                    <div
                        key={option.id}
                        className={away ? "q-bank-row is-away" : "q-bank-row"}
                    >
                        {away ? (
                            <ChipBody isStatic>{option.text}</ChipBody>
                        ) : (
                            <Chip id={option.id}>{option.text}</Chip>
                        )}
                    </div>
                );
            })}
        </>
    );

    const zoneSizer = (
        <div className="q-zone-size" aria-hidden="true">
            {question.options.map((option) => (
                <ChipBody key={option.id} isStatic>
                    {option.text}
                </ChipBody>
            ))}
        </div>
    );

    const slots = question.options.map((_, index) => {
        const boxId = slotId(index);
        const placed = pairs[boxId];

        if (props.mode === "graded") {
            const correct = props.result.correctOrder[index];
            const isCorrect = correct !== undefined && placed === correct;

            return (
                <div
                    key={boxId}
                    className={
                        isCorrect ? "q-zone is-correct" : "q-zone is-wrong"
                    }
                >
                    <span className="pos">{index + 1}</span>
                    {index === 0 && zoneSizer}
                    <ChipBody isStatic>{optionText(placed)}</ChipBody>
                    <span className="verdict-mark" aria-hidden="true">
                        {isCorrect ? "✓" : "✗"}
                    </span>
                    <span className="visually-hidden">
                        {isCorrect ? "correct" : "incorrect"}
                    </span>
                </div>
            );
        }

        const droppedOption = question.options.find(
            (option) => option.id === placed,
        );

        return (
            <Droppable key={boxId} id={boxId} className="q-zone">
                <span className="pos" aria-hidden="true">
                    {index + 1}
                </span>
                {index === 0 && zoneSizer}
                {droppedOption ? (
                    <Chip id={droppedOption.id}>{droppedOption.text}</Chip>
                ) : (
                    <span className="q-zone-empty">drop item here</span>
                )}
                <span className="verdict-mark" aria-hidden="true" />
            </Droppable>
        );
    });

    if (props.mode === "graded") {
        const result = props.result;
        return (
            <>
                <QuestionPrompt question={question} sub={DRAG_HINT} />
                <div className="q-dnd">
                    <div className="q-dnd-bank" aria-hidden="true">
                        {bankContent}
                    </div>
                    <div className="q-dnd-slots">{slots}</div>
                </div>
                {menuFallback}
                {!result.isCorrect && (
                    <div className="q-order-key">
                        <h4>Correct order</h4>
                        <ol role="list">
                            {result.correctOrder.map((optionId, index) => {
                                const missed =
                                    pairs[slotId(index)] !== optionId;

                                return (
                                    <li
                                        key={optionId}
                                        className={
                                            missed ? "is-missed" : undefined
                                        }
                                    >
                                        <span className="pos">{index + 1}</span>
                                        <span className="txt">
                                            {optionText(optionId)}
                                        </span>
                                        {missed && (
                                            <span className="dev">
                                                <span className="visually-hidden">
                                                    {", "}
                                                </span>
                                                you placed{" "}
                                                {optionText(
                                                    pairs[slotId(index)],
                                                )}
                                            </span>
                                        )}
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                )}
                <Verdict
                    isCorrect={result.isCorrect}
                    explanation={result.explanation}
                />
            </>
        );
    }

    return (
        <>
            <QuestionPrompt question={question} sub={DRAG_HINT} />
            <DragDropProvider
                sensors={SENSORS}
                plugins={PLUGINS}
                onDragEnd={(event) => {
                    if (event.canceled) return;

                    const { source, target } = event.operation;

                    if (!source?.id || !target?.id) return;

                    applyDrop(String(source.id), String(target.id));
                }}
            >
                <div className="q-dnd">
                    <Droppable id={BANK_ID} className="q-dnd-bank">
                        {bankContent}
                    </Droppable>

                    <div className="q-dnd-slots">{slots}</div>
                </div>

                {menuFallback}

                <DragOverlay>
                    {(source) => {
                        const option = question.options.find(
                            (item) => item.id === String(source.id),
                        );
                        return option ? (
                            <ChipBody decorative>{option.text}</ChipBody>
                        ) : null;
                    }}
                </DragOverlay>
            </DragDropProvider>
        </>
    );
};

export default DragOrderField;

type DroppableProps = {
    id: string;
    className: string;
    children: ReactNode;
};

const Droppable = ({ id, className, children }: DroppableProps) => {
    const { ref, isDropTarget } = useDroppable({ id });

    return (
        <div ref={ref} className={isDropTarget ? `${className} over` : className}>
            {children}
        </div>
    );
};

type ChipBodyProps = {
    children: ReactNode;
    elementRef?: (element: Element | null) => void;
    dragging?: boolean;
    decorative?: boolean;
    isStatic?: boolean;
};

const ChipBody = ({
    children,
    elementRef,
    dragging,
    decorative,
    isStatic,
}: ChipBodyProps) => (
    <div
        ref={elementRef}
        className={`q-chip${dragging ? " dragging" : ""}${
            isStatic ? " is-static" : ""
        }`}
        aria-hidden={decorative || undefined}
    >
        <span className="handle" aria-hidden="true">
            ⋮⋮
        </span>
        <span>{children}</span>
    </div>
);

type ChipProps = {
    id: string;
    children: ReactNode;
};

const Chip = ({ id, children }: ChipProps) => {
    const { ref, isDragSource } = useDraggable({ id });

    return (
        <ChipBody elementRef={ref} dragging={isDragSource}>
            {children}
        </ChipBody>
    );
};
