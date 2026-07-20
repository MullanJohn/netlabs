type Props = {
    hasResult: boolean;
    checking: boolean;
    disabled: boolean;
    onClick: () => void;
};

const CheckButton = ({ hasResult, checking, disabled, onClick }: Props) => (
    <button
        className="btn primary"
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-keyshortcuts="Enter"
    >
        {hasResult ? "Checked" : checking ? "Checking…" : "Check answer"}
        <span className="kbd" aria-hidden="true">
            ⏎
        </span>
    </button>
);

export default CheckButton;
