import type { Line } from "./parse";
import { Lines } from "./Lines";

const CodeBody = ({ lines }: { lines: Line[] }) => (
    <pre>
        <span className="gutter" aria-hidden="true">
            {lines.map((_, i) => (
                <span key={i}>{i + 1}</span>
            ))}
        </span>
        <code>
            <Lines lines={lines} />
        </code>
    </pre>
);

export default CodeBody;
