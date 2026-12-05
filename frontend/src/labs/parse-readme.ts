interface ReadmeMeta {
    title: string;
    labCode: string;
    difficulty: string;
    estTime: string;
    estMinutes: number;
    topologySummary: string;
    examMapping: string;
    references: string;
}

interface ParsedReadme {
    meta: ReadmeMeta;
    body: string;
}

const TABLE_ROW = /^\|([^|]+)\|(.*)\|\s*$/;

export function skipRule(lines: string[], index: number): number {
    while (index < lines.length && lines[index].trim() === "") index += 1;
    if (index < lines.length && lines[index].trim() === "---") {
        index += 1;
        while (index < lines.length && lines[index].trim() === "") index += 1;
    }
    return index;
}

export function parseReadme(markdown: string, labId: string): ParsedReadme {
    const lines = markdown.split("\n");
    let title = "";

    let index = 0;
    for (; index < lines.length; index += 1) {
        const heading = lines[index].match(/^#\s+(.+?)\s*$/);
        if (heading) {
            title = heading[1];
            index += 1;
            break;
        }
    }
    if (!title) throw new Error(`labs: ${labId} README has no title heading`);

    const fields: Record<string, string> = {};
    while (index < lines.length && !TABLE_ROW.test(lines[index])) index += 1;
    for (; index < lines.length; index += 1) {
        const row = lines[index].match(TABLE_ROW);
        if (!row) break;
        fields[row[1].replaceAll("*", "").trim().toLowerCase()] = row[2].trim();
    }
    const field = (label: string): string => {
        const value = fields[label];
        if (!value) {
            throw new Error(
                `labs: ${labId} README is missing the ${label} row`,
            );
        }
        return value;
    };

    const estTime = field("est. time");
    const minutes = estTime.match(/(\d+)/);
    if (!minutes) {
        throw new Error(`labs: ${labId} Est. time has no number: ${estTime}`);
    }

    return {
        meta: {
            title,
            labCode: field("lab id"),
            difficulty: field("difficulty"),
            estTime,
            estMinutes: Number(minutes[1]),
            topologySummary: field("topology"),
            examMapping: field("exam mapping"),
            references: field("references"),
        },
        body: lines.slice(skipRule(lines, index)).join("\n"),
    };
}
