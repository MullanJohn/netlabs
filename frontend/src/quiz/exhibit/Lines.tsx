import type { Line as LineSegments } from "./parse";

type LineProps = {
    line: LineSegments;
    className?: string;
};

export const Line = ({ line, className = "ln" }: LineProps) => (
    <span className={className}>
        {line.map((segment, i) =>
            segment.cls ? (
                <span className={segment.cls} key={i}>
                    {segment.text}
                </span>
            ) : (
                segment.text
            ),
        )}
    </span>
);

export const Lines = ({ lines }: { lines: LineSegments[] }) => (
    <>
        {lines.map((line, i) => (
            <Line line={line} key={i} />
        ))}
    </>
);
