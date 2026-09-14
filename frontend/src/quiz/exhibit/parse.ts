import type { Exhibit } from "../types/quiz-types";

type Segment = { text: string; cls?: string };
export type Line = Segment[];

export type CaptureBlock = { command?: Line; output: Line[] };
export type ConfigSection = { host?: string; note?: string; lines: Line[] };
type Align = "right" | undefined;
export type Table = {
    caption?: string;
    head: string[];
    align: Align[];
    rows: string[][];
};

export type ParsedExhibit =
    | { kind: "capture"; blocks: CaptureBlock[] }
    | { kind: "config"; sections: ConfigSection[] }
    | { kind: "table"; tables: Table[]; note?: string }
    | { kind: "code"; lines: Line[] };

const PROMPT = /^([A-Za-z0-9_.()-]+[#>] ?)(.*)$/;
const STAMP =
    /^\*?[A-Z][a-z]{2} {1,2}\d{1,2} \d{2}:\d{2}:\d{2}(?:\.\d{1,3})?:?/;
const MNEMONIC = /%[A-Z0-9_]+-\d-[A-Z0-9_]+:?/;
const DEVICE = /^!\s*([A-Z][A-Za-z0-9_-]*)(?:\s+(.*?))?\s*$/;
const DELIMITER = /^\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?$/;
const NUMBER = /^\d+(?:\.\d+)?$/;
const STRING = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;

const HASH_COMMENT = /^((?:[^"'#]|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')*)(#.*)$/;
const HASH_LANGS = new Set(["python", "yaml", "terraform"]);

const LANG_TESTS: [string, RegExp][] = [
    [
        "http",
        /^\s*(\$ )?(HTTP\/\d|(GET|POST|PUT|PATCH|DELETE) (\/|https?:)|curl )/m,
    ],
    ["json", /^\s*[{[]/],
    ["xml", /^\s*<(\?xml|[a-zA-Z])/],
    ["terraform", /^\s*(resource|provider|variable|terraform|data)\s+"/m],
    ["yang", /^\s*(module|container|list|leaf|leaf-list|grouping)\s+\S+\s*\{/m],
    [
        "python",
        /^\s*(import |from \S+ import |def |class |print\(|for \S+ in )/m,
    ],
    ["yaml", /^\s*(- name:|hosts:|tasks:|[\w-]+:[ \t]+\S)/m],
    ["python", /^\s*\w+\s*=\s*\S/m],
];

function trimTrailingBlank(lines: Line[]) {
    while (lines.length && lines[lines.length - 1].every((s) => !s.text)) {
        lines.pop();
    }
}

function outputLine(text: string): Line {
    const line: Line = [];
    let rest = text;
    const stamp = STAMP.exec(rest);
    if (stamp) {
        line.push({ text: stamp[0], cls: "ts" });
        rest = rest.slice(stamp[0].length);
    }
    const mnemonic = MNEMONIC.exec(rest);
    if (mnemonic) {
        if (mnemonic.index) line.push({ text: rest.slice(0, mnemonic.index) });
        line.push({ text: mnemonic[0], cls: "mn" });
        rest = rest.slice(mnemonic.index + mnemonic[0].length);
    }
    if (rest) line.push({ text: rest });
    return line;
}

function parseCapture(content: string): ParsedExhibit {
    const blocks: CaptureBlock[] = [{ output: [] }];
    for (const raw of content.split("\n")) {
        const match = PROMPT.exec(raw);
        if (match?.[2]) {
            trimTrailingBlank(blocks[blocks.length - 1].output);
            blocks.push({
                command: [{ text: match[1], cls: "p" }, { text: match[2] }],
                output: [],
            });
            continue;
        }
        blocks[blocks.length - 1].output.push(
            match ? [{ text: raw, cls: "p" }] : outputLine(raw),
        );
    }
    trimTrailingBlank(blocks[blocks.length - 1].output);
    if (!blocks[0].output.length) blocks.shift();
    return { kind: "capture", blocks };
}

function configLine(text: string): Line {
    if (text.startsWith("!")) return [{ text, cls: "c" }];
    if (text.trim() && !/^\s/.test(text)) return [{ text, cls: "h" }];
    return [{ text }];
}

function parseConfig(content: string): ParsedExhibit {
    const lines = content.split("\n");
    const headers = lines.flatMap((l, i) => (DEVICE.test(l) ? [i] : []));
    const configFollows = (start: number, end: number) =>
        lines.slice(start + 1, end).some((l) => l.trim() && !l.startsWith("!"));
    const sectioned =
        headers.length > 1 &&
        headers.every((h, i) =>
            configFollows(h, headers[i + 1] ?? lines.length),
        );
    const sections: ConfigSection[] = [{ lines: [] }];
    for (const raw of lines) {
        const match = sectioned ? DEVICE.exec(raw) : null;
        if (match) {
            trimTrailingBlank(sections[sections.length - 1].lines);
            const note = match[2]?.replace(/^\((.*)\)$/, "$1");
            sections.push({ host: match[1], note, lines: [] });
            continue;
        }
        sections[sections.length - 1].lines.push(configLine(raw));
    }
    trimTrailingBlank(sections[sections.length - 1].lines);
    if (!sections[0].lines.length) sections.shift();
    return { kind: "config", sections };
}

function splitRow(line: string): string[] {
    let cells = line.trim();
    if (cells.startsWith("|")) cells = cells.slice(1);
    if (cells.endsWith("|")) cells = cells.slice(0, -1);
    return cells.split("|").map((c) => c.trim());
}

function alignOf(marker: string, column: string[]): Align {
    if (marker.startsWith(":")) return undefined;
    const numeric = column.length > 0 && column.every((c) => NUMBER.test(c));
    return marker.endsWith(":") || numeric ? "right" : undefined;
}

function parseTables(content: string): ParsedExhibit {
    const lines = content.split("\n");
    const tables: Table[] = [];
    let pending: string[] = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (
            !line.trim().startsWith("|") ||
            !DELIMITER.test(lines[i + 1] ?? "")
        ) {
            if (line.trim()) pending.push(line);
            i += 1;
            continue;
        }
        const head = splitRow(line);
        const markers = splitRow(lines[i + 1]);
        if (markers.length !== head.length) {
            throw new Error(
                `Table delimiter row does not match header: ${line}`,
            );
        }
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().startsWith("|")) {
            const row = splitRow(lines[i]);
            if (row.length !== head.length) {
                throw new Error(`Table row does not match header: ${lines[i]}`);
            }
            rows.push(row);
            i += 1;
        }
        tables.push({
            caption: pending.length
                ? pending.map((l) => l.trim()).join("\n")
                : undefined,
            head,
            align: markers.map((m, col) =>
                alignOf(
                    m,
                    rows.map((r) => r[col]),
                ),
            ),
            rows,
        });
        pending = [];
    }
    if (!tables.length)
        throw new Error("topology-table exhibit contains no table");
    return {
        kind: "table",
        tables,
        note: pending.length ? pending.join("\n") : undefined,
    };
}

function detectLang(content: string): string | undefined {
    return LANG_TESTS.find(([, test]) => test.test(content))?.[0];
}

function codeLine(text: string, lang?: string): Line {
    if (
        lang === "http" &&
        /^(HTTP\/\d|(GET|POST|PUT|PATCH|DELETE) \/)/.test(text)
    ) {
        return [{ text, cls: "st" }];
    }
    const split = lang && HASH_LANGS.has(lang) ? HASH_COMMENT.exec(text) : null;
    const code = split ? split[1] : text;
    const line: Line = [];
    let last = 0;
    for (const match of code.matchAll(STRING)) {
        if (match.index > last)
            line.push({ text: code.slice(last, match.index) });
        line.push({ text: match[0], cls: "s" });
        last = match.index + match[0].length;
    }
    if (last < code.length) line.push({ text: code.slice(last) });
    if (split) line.push({ text: split[2], cls: "c" });
    return line;
}

function parseCode(content: string, lang = detectLang(content)): ParsedExhibit {
    const lines = content.split("\n").map((l) => codeLine(l, lang));
    trimTrailingBlank(lines);
    return { kind: "code", lines };
}

function parseConfigSnippet(content: string): ParsedExhibit {
    if (content.split("\n").some((l) => PROMPT.exec(l)?.[2]))
        return parseCapture(content);
    const lang = detectLang(content);
    if (lang === "json" || lang === "terraform")
        return parseCode(content, lang);
    return parseConfig(content);
}

export function parseExhibit({ type, content }: Exhibit): ParsedExhibit {
    switch (type) {
        case "show-output":
            return parseCapture(content);
        case "config-snippet":
            return parseConfigSnippet(content);
        case "topology-table":
            return parseTables(content);
        case "code-snippet":
            return parseCode(content);
        case "diagram-mermaid":
        case "diagram-png":
            throw new Error(`Exhibit type ${type} has no renderer yet`);
        default:
            throw new Error(`Unknown exhibit type ${type satisfies never}`);
    }
}
