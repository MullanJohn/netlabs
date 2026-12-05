import { useEffect, useRef, useState } from "react";
import type { Exhibit } from "../types/quiz-types";
import { parseExhibit, type ParsedExhibit } from "./parse";
import CaptureBody from "./CaptureBody";
import ConfigBody from "./ConfigBody";
import TableBody from "./TableBody";
import CodeBody from "./CodeBody";

function body(parsed: ParsedExhibit) {
    switch (parsed.kind) {
        case "capture":
            return <CaptureBody blocks={parsed.blocks} />;
        case "config":
            return <ConfigBody sections={parsed.sections} />;
        case "table":
            return <TableBody tables={parsed.tables} note={parsed.note} />;
        case "code":
            return <CodeBody lines={parsed.lines} />;
    }
}

const ExhibitView = ({ exhibit }: { exhibit: Exhibit }) => {
    const parsed = parseExhibit(exhibit);
    const ref = useRef<HTMLElement>(null);
    const [scrolls, setScrolls] = useState(false);

    useEffect(() => {
        const figure = ref.current!;
        const observer = new ResizeObserver(() =>
            setScrolls(figure.scrollWidth > figure.clientWidth),
        );
        observer.observe(figure);
        for (const child of figure.children) observer.observe(child);
        return () => observer.disconnect();
    }, [exhibit]);

    return (
        <figure
            ref={ref}
            className={`exhibit ${parsed.kind}`}
            aria-label={`${exhibit.type.replace("-snippet", "").replaceAll("-", " ")} exhibit`}
            tabIndex={scrolls ? 0 : undefined}
            data-arrow-owner={scrolls ? "" : undefined}
        >
            {body(parsed)}
        </figure>
    );
};

export default ExhibitView;
