import { LAB_DIFFICULTIES } from "../../labs/taxonomy";
import {
    highlight,
    setupBrowse,
    sortParts,
    tokenize,
    type BrowseState,
} from "../browse/browse-list";

const list = document.querySelector<HTMLElement>("[data-browse-list]")!;

interface LabRow {
    el: HTMLAnchorElement;
    number: number;
    difficulty: string;
    exams: string[];
    minutes: number;
    search: string;
    titleEl: HTMLElement;
    codeEl: HTMLElement;
    titleText: string;
    codeText: string;
}

const rows: LabRow[] = Array.from(
    list.querySelectorAll<HTMLAnchorElement>(".qrow"),
).map((el) => {
    const titleEl = el.querySelector<HTMLElement>(".qstem .t")!;
    const codeEl = el.querySelector<HTMLElement>(".qstem small")!;
    return {
        el,
        number: Number(el.dataset.number),
        difficulty: el.dataset.difficulty!,
        exams: el.dataset.exams!.split(" "),
        minutes: Number(el.dataset.minutes),
        search: el.dataset.search!,
        titleEl,
        codeEl,
        titleText: titleEl.textContent!,
        codeText: codeEl.textContent!,
    };
});

const DIFFICULTY_RANK: Record<string, number> = Object.fromEntries(
    LAB_DIFFICULTIES.map((difficulty, rank) => [
        difficulty.toLowerCase(),
        rank,
    ]),
);

const SORT_KEYS = ["id", "title", "difficulty", "time"] as const;
type SortKey = (typeof SORT_KEYS)[number];

function matches(
    row: LabRow,
    facets: BrowseState<SortKey>["facets"],
    tokens: string[],
    skipDifficulty = false,
): boolean {
    if (
        !skipDifficulty &&
        facets.difficulty !== "all" &&
        row.difficulty !== facets.difficulty
    )
        return false;
    if (facets.exam !== "all" && !row.exams.includes(facets.exam)) return false;
    return tokens.every((token) => row.search.includes(token));
}

setupBrowse<SortKey>({
    noun: "labs",
    sortKeys: SORT_KEYS,
    apply(state) {
        const { key, desc } = sortParts(state.sort);
        const tokens = tokenize(state.query);
        const visible = rows
            .filter((row) => matches(row, state.facets, tokens))
            .sort((a, b) => {
                let result = 0;
                if (key === "title")
                    result = a.titleText.localeCompare(b.titleText);
                else if (key === "difficulty")
                    result =
                        DIFFICULTY_RANK[a.difficulty] -
                        DIFFICULTY_RANK[b.difficulty];
                else if (key === "time") result = a.minutes - b.minutes;
                result = result || a.number - b.number;
                return desc ? -result : result;
            });
        for (const row of visible) {
            highlight(row.titleEl, row.titleText, tokens);
            highlight(row.codeEl, row.codeText, tokens);
            row.el.tabIndex = -1;
        }
        list.replaceChildren(...visible.map((row) => row.el));
        const chipCounts = new Map<string, number>();
        for (const row of rows) {
            if (!matches(row, state.facets, tokens, true)) continue;
            chipCounts.set(
                row.difficulty,
                (chipCounts.get(row.difficulty) ?? 0) + 1,
            );
        }
        return { count: visible.length, chipCounts };
    },
});
