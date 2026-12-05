import { useId } from "react";
import type { LoadError } from "../data/api-client";

type Props = { message: string } | { error: LoadError; onRetry: () => void };

const QuizStatus = (props: Props) => {
    const messageId = useId();

    return (
        <div className="main">
            <div className="quiz-status" role="status">
                <p id={messageId}>
                    {"error" in props ? props.error.message : props.message}
                </p>
                {"error" in props && props.error.retryable && (
                    <button
                        className="bank-action"
                        type="button"
                        onClick={props.onRetry}
                        aria-describedby={messageId}
                        autoFocus
                    >
                        Try again
                    </button>
                )}
            </div>
        </div>
    );
};

export default QuizStatus;
