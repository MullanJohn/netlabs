import { sortParts, tokenize } from "../browse/browse-list";
import type { BankQuestion } from "../../data/bank-types";

type BankFilters = {
    domain: string;
    query: string;
};

export const BANK_SORT_KEYS = ["id", "type", "stem"] as const;
export type BankSortKey = (typeof BANK_SORT_KEYS)[number];
export type BankSort = BankSortKey | `${BankSortKey}-desc`;

export function buildSearchIndex(
    questions: readonly BankQuestion[],
    topicTitles: ReadonlyMap<string, string>,
): Map<string, string> {
    const index = new Map<string, string>();
    for (const question of questions) {
        const title = topicTitles.get(question.sub_topic_id) ?? "";
        index.set(
            question.id,
            `${question.stem} ${question.id} ${question.sub_topic_id} ${title}`.toLowerCase(),
        );
    }
    return index;
}

type BankView = {
    visible: BankQuestion[];
    domainCounts: Map<string, number>;
};

export function computeBankView(
    questions: readonly BankQuestion[],
    filters: BankFilters,
    searchIndex: ReadonlyMap<string, string>,
): BankView {
    const tokens = tokenize(filters.query);
    const visible: BankQuestion[] = [];
    const domainCounts = new Map<string, number>();
    for (const question of questions) {
        if (tokens.length > 0) {
            const haystack = searchIndex.get(question.id) ?? "";
            if (!tokens.every((token) => haystack.includes(token))) continue;
        }
        domainCounts.set(
            question.topic_id,
            (domainCounts.get(question.topic_id) ?? 0) + 1,
        );
        if (filters.domain === "all" || question.topic_id === filters.domain) {
            visible.push(question);
        }
    }
    return { visible, domainCounts };
}

const idCollator = new Intl.Collator("en", { numeric: true });

export function sortQuestions(
    questions: readonly BankQuestion[],
    sort: BankSort,
): BankQuestion[] {
    const { key, desc } = sortParts(sort);
    const byId = (a: BankQuestion, b: BankQuestion) =>
        idCollator.compare(a.id, b.id);
    const primary =
        key === "type"
            ? (a: BankQuestion, b: BankQuestion) =>
                  a.question_type.localeCompare(b.question_type)
            : key === "stem"
              ? (a: BankQuestion, b: BankQuestion) =>
                    a.stem.localeCompare(b.stem)
              : byId;
    const sorted = [...questions];
    sorted.sort((a, b) => {
        const order = primary(a, b);
        return (desc ? -order : order) || byId(a, b);
    });
    return sorted;
}

export function boostIdMatches(
    questions: readonly BankQuestion[],
    query: string,
): BankQuestion[] {
    const token = query.trim().toLowerCase();
    if (token.length < 2 || /\s/.test(token)) return [...questions];
    const hits: BankQuestion[] = [];
    const rest: BankQuestion[] = [];
    for (const question of questions) {
        if (
            question.id.toLowerCase().startsWith(token) ||
            question.sub_topic_id.toLowerCase().startsWith(token)
        ) {
            hits.push(question);
        } else {
            rest.push(question);
        }
    }
    return hits.length > 0 ? [...hits, ...rest] : rest;
}
