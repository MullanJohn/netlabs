import { useEffect, useState } from "react";

type Props = {
    hasResult: boolean;
    checking: boolean;
    disabled: boolean;
    onClick: () => void;
};

const MOUNT_DELAY_MS = 300;

const CheckButton = ({ hasResult, checking, disabled, onClick }: Props) => {
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!checking) {
            setBusy(false);
            return;
        }
        const showTimer = setTimeout(() => setBusy(true), MOUNT_DELAY_MS);
        return () => clearTimeout(showTimer);
    }, [checking]);

    return (
        <button
            className={`btn primary${checking ? " is-checking" : ""}`}
            type="button"
            onClick={onClick}
            disabled={disabled && !checking}
            aria-disabled={checking || undefined}
            aria-busy={checking || undefined}
            aria-keyshortcuts="Enter"
        >
            <span className="check-btn-label">
                {hasResult ? "Checked" : "Check answer"}
            </span>
            {busy && checking ? (
                <span className="check-busy" aria-hidden="true">
                    {Array.from({ length: 9 }, (_, index) => (
                        <span key={index} className="check-busy-cell" />
                    ))}
                </span>
            ) : (
                <span className="kbd" aria-hidden="true">
                    ⏎
                </span>
            )}
        </button>
    );
};

export default CheckButton;
