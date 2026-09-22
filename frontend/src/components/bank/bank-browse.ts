import { fetchBankQuestions } from "../../data/bank-client";
import { questionTypeShort } from "../../quiz/session/labels";
import {
    BANK_SORTS,
    boostIdMatches,
    buildSearchIndex,
    computeBankView,
    matchRanges,
    snippetStart,
    sortParts,
    sortQuestions,
    tokenize,
    type BankFilters,
    type BankSort,
    type BankSortKey,
} from "./bank-list";
import type { BankQuestion } from "../../data/bank-types";

const CHUNK = 100;

const page = document.querySelector<HTMLElement>("[data-bank-page]")!;
const list = document.querySelector<HTMLElement>("[data-bank-list]")!;
const sentinel = document.querySelector<HTMLElement>("[data-bank-sentinel]")!;
const shownEl = document.querySelector<HTMLElement>("[data-bank-shown]")!;
const countEl = document.querySelector<HTMLElement>("[data-bank-count]")!;
const chipRow = document.querySelector<HTMLElement>("[data-bank-domains]")!;
const sortButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-bank-sort]"),
);
const searchInput =
    document.querySelector<HTMLInputElement>("[data-bank-search]")!;
const statusEl = document.querySelector<HTMLElement>("[data-bank-status]")!;
const randomButton =
    document.querySelector<HTMLButtonElement>("[data-bank-random]")!;
const clearButton =
    document.querySelector<HTMLButtonElement>("[data-bank-clear]")!;
const slashHint = document.querySelector<HTMLElement>("[data-bank-slash]")!;

const topicTitles = new Map<string, string>(
    Object.entries(
        JSON.parse(
            document.querySelector("[data-bank-topics]")?.textContent ?? "{}",
        ) as Record<string, string>,
    ),
);

let loaded = false;
let questions: BankQuestion[] = [];
let sorted: BankQuestion[] = [];
let visible: BankQuestion[] = [];
let searchIndex: ReadonlyMap<string, string> = new Map();
let rendered = 0;
let selectedRow: HTMLElement | null = null;
let queryTokens: string[] = [];

function rowIndex(row: Element | null): number {
    return row ? Array.prototype.indexOf.call(list.children, row) : -1;
}

function appendHighlighted(
    cell: HTMLElement,
    text: string,
    snippet = false,
): boolean {
    if (queryTokens.length === 0) {
        cell.textContent = text;
        return false;
    }
    const ranges = matchRanges(text, queryTokens);
    if (ranges.length === 0) {
        cell.textContent = text;
        return false;
    }
    let display = text;
    let shift = 0;
    if (snippet) {
        const start = snippetStart(text, ranges[0].start);
        if (start > 0) {
            display = `…${text.slice(start)}`;
            shift = start - 1;
        }
    }
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const { start, end } of ranges) {
        const from = start - shift;
        const to = end - shift;
        if (to <= cursor) continue;
        if (from > cursor) {
            fragment.append(display.slice(cursor, from));
        }
        const markEl = document.createElement("mark");
        markEl.textContent = display.slice(Math.max(from, cursor), to);
        fragment.append(markEl);
        cursor = to;
    }
    if (cursor < display.length) fragment.append(display.slice(cursor));
    cell.replaceChildren(fragment);
    return true;
}
const filters: BankFilters = {
    domain: "all",
    query: "",
};
let sort: BankSort = "id";

function practiceHref(question: BankQuestion): string {
    const params = contextParams();
    if (visible.length < 2) params.delete("q");
    params.set("question", question.id);
    params.set("track", page.dataset.trackSlug!);
    return `/quiz/?${params.toString()}`;
}

function buildCell(className: string): HTMLSpanElement {
    const cell = document.createElement("span");
    cell.className = className;
    return cell;
}

function buildRow(question: BankQuestion): HTMLAnchorElement {
    const row = document.createElement("a");
    row.className = "qrow";
    row.href = practiceHref(question);
    row.tabIndex = -1;

    const num = buildCell("qnum");
    appendHighlighted(num, question.id);

    const stem = buildCell("qstem");
    appendHighlighted(stem, question.stem, true);

    const topic = buildCell("qtopic");
    const title = topicTitles.get(question.sub_topic_id) ?? "";
    topic.title = title;
    const idMarked = appendHighlighted(topic, question.sub_topic_id);
    if (!idMarked && title && queryTokens.length > 0) {
        const lowerTitle = title.toLowerCase();
        if (queryTokens.some((token) => lowerTitle.includes(token))) {
            const markEl = document.createElement("mark");
            markEl.textContent = question.sub_topic_id;
            topic.replaceChildren(markEl);
        }
    }

    const type = buildCell("qtype");
    type.textContent = questionTypeShort(question.question_type);

    row.append(num, stem, topic, type);
    return row;
}

function renderMore() {
    const next = visible.slice(rendered, rendered + CHUNK);
    list.append(...next.map((question) => buildRow(question)));
    rendered += next.length;
}

function fillViewport() {
    const viewportBottom =
        window.innerHeight || document.documentElement.clientHeight;
    while (
        rendered < visible.length &&
        sentinel.getBoundingClientRect().top <= viewportBottom
    ) {
        renderMore();
    }
}

function showState(text: string, isError = false) {
    visible = [];
    rendered = 0;
    selectedRow = null;
    if (list.contains(document.activeElement)) searchInput.focus();
    const span = document.createElement("span");
    span.className = isError ? "list-state error" : "list-state";
    span.textContent = text;
    list.replaceChildren(span);
}

function updateCounts(domainTallies: ReadonlyMap<string, number>) {
    shownEl.textContent = String(visible.length);
    countEl.textContent = String(questions.length);
    for (const chip of chipRow.querySelectorAll<HTMLElement>(".chip-f")) {
        const badge = chip.querySelector(".c");
        if (!badge || !chip.dataset.domain) continue;
        badge.textContent = String(domainTallies.get(chip.dataset.domain) ?? 0);
    }
}

function setDomain(domain: string) {
    filters.domain = domain;
    for (const chip of chipRow.querySelectorAll<HTMLElement>(".chip-f")) {
        const active = chip.dataset.domain === domain;
        chip.classList.toggle("on", active);
        chip.setAttribute("aria-pressed", String(active));
    }
}

function resort() {
    sorted = sortQuestions(questions, sort);
}

let statusTimer = 0;
function announceCount() {
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
        statusEl.textContent =
            visible.length === 0
                ? "no matching questions"
                : `${visible.length} results`;
    }, 500);
}

function hasActiveFacets(): boolean {
    return filters.domain !== "all";
}

function actionButton(label: string, onClick: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bank-action";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
}

function showEmptyState() {
    const wrap = document.createElement("div");
    wrap.className = "bank-empty";
    const message = document.createElement("span");
    message.className = "list-state";
    const query = filters.query.trim();
    const shortQuery = query.length > 40 ? `${query.slice(0, 40)}…` : query;
    message.textContent = query
        ? `no results for "${shortQuery}"`
        : "no matching questions";
    wrap.append(message);
    if (query) wrap.append(actionButton("clear search", clearSearch));
    if (hasActiveFacets()) {
        wrap.append(actionButton("clear filters", clearFacets));
    }
    list.replaceChildren(wrap);
}

function refresh() {
    if (!loaded) {
        if (contextParams().toString()) {
            showState("loading questions...");
            shownEl.textContent = "…";
        }
        return;
    }
    const hadListFocus =
        document.activeElement !== null &&
        list.contains(document.activeElement);
    const previousIndex = rowIndex(selectedRow);
    queryTokens = tokenize(filters.query);
    if (queryTokens.length > 0 && searchIndex.size === 0) {
        searchIndex = buildSearchIndex(questions, topicTitles);
    }
    const view = computeBankView(sorted, filters, searchIndex);
    visible = boostIdMatches(view.visible, filters.query);
    rendered = 0;
    selectedRow = null;
    list.replaceChildren();
    if (visible.length === 0) {
        showEmptyState();
        if (hadListFocus) searchInput.focus();
    } else {
        renderMore();
        fillViewport();
        if (hadListFocus) {
            select(Math.max(previousIndex, 0));
        } else {
            (list.children[0] as HTMLElement).tabIndex = 0;
        }
    }
    updateCounts(view.domainCounts);
    announceCount();
}

function select(index: number) {
    if (visible.length === 0) return;
    const clamped = Math.min(Math.max(index, 0), visible.length - 1);
    while (rendered <= clamped) renderMore();
    if (selectedRow) selectedRow.tabIndex = -1;
    (list.children[0] as HTMLElement).tabIndex = -1;
    selectedRow = list.children[clamped] as HTMLElement;
    selectedRow.tabIndex = 0;
    selectedRow.focus({ preventScroll: true });
    selectedRow.scrollIntoView({ block: "nearest" });
}

function pickRandom() {
    if (visible.length === 0) return;
    const question = visible[Math.floor(Math.random() * visible.length)];
    window.location.href = practiceHref(question);
}

chipRow.addEventListener("click", (event) => {
    const chip = (event.target as HTMLElement).closest<HTMLElement>(".chip-f");
    if (!chip) return;
    setDomain(chip.dataset.domain ?? "all");
    syncUrl(true);
    refresh();
});

const SORT_LABELS: Record<BankSortKey, string> = {
    id: "catalog #",
    stem: "question",
    type: "type",
};

function renderSortHeaders() {
    const { key, desc } = sortParts(sort);
    for (const button of sortButtons) {
        const active = button.dataset.bankSort === key;
        const arrow = button.querySelector("[data-bank-arrow]")!;
        const note = button.querySelector("[data-bank-note]")!;
        if (active) {
            button.dataset.dir = desc ? "desc" : "asc";
            arrow.textContent = desc ? "▼" : "▲";
            note.textContent = desc
                ? ", sorted descending"
                : ", sorted ascending";
        } else {
            delete button.dataset.dir;
            arrow.textContent = "↕";
            note.textContent = "";
        }
    }
}

function announceSort() {
    const { key, desc } = sortParts(sort);
    window.clearTimeout(statusTimer);
    statusEl.textContent = `sorted by ${SORT_LABELS[key]}, ${desc ? "descending" : "ascending"}`;
}

function setSort(key: BankSortKey) {
    const current = sortParts(sort);
    sort = current.key === key && !current.desc ? `${key}-desc` : key;
    renderSortHeaders();
    syncUrl(true);
    resort();
    refresh();
    announceSort();
}

for (const button of sortButtons) {
    button.addEventListener("click", () => {
        setSort(button.dataset.bankSort as BankSortKey);
    });
}

let searchFrame = 0;
searchInput.addEventListener("input", () => {
    filters.query = searchInput.value;
    syncClearButton();
    syncUrlDebounced();
    cancelAnimationFrame(searchFrame);
    searchFrame = requestAnimationFrame(refresh);
});

window.addEventListener("popstate", applyUrlState);
window.addEventListener("pageshow", (event) => {
    if (event.persisted) applyUrlState();
});

const DEFAULT_SORT: BankSort = "id";

function contextParams(): URLSearchParams {
    const params = new URLSearchParams();
    if (filters.domain !== "all") params.set("domain", filters.domain);
    if (sort !== DEFAULT_SORT) params.set("sort", sort);
    const query = filters.query.trim();
    if (query) params.set("q", query);
    return params;
}

function currentUrl(): string {
    const encoded = contextParams().toString();
    return encoded ? `${location.pathname}?${encoded}` : location.pathname;
}

function syncUrl(push: boolean) {
    const url = currentUrl();
    if (url === location.pathname + location.search) return;
    if (push) history.pushState(null, "", url);
    else history.replaceState(null, "", url);
}

let urlTimer = 0;
function syncUrlDebounced() {
    window.clearTimeout(urlTimer);
    urlTimer = window.setTimeout(() => syncUrl(false), 300);
}

function applyUrlState() {
    const params = new URLSearchParams(location.search);
    const domain = params.get("domain") ?? "all";
    const domainChip = chipRow.querySelector<HTMLElement>(
        `[data-domain="${CSS.escape(domain)}"]`,
    );
    setDomain(domainChip ? domain : "all");
    const sortParam = params.get("sort") ?? DEFAULT_SORT;
    sort = BANK_SORTS.has(sortParam) ? (sortParam as BankSort) : DEFAULT_SORT;
    renderSortHeaders();
    filters.query = params.get("q") ?? "";
    searchInput.value = filters.query;
    syncClearButton();
    if (loaded) resort();
    refresh();
}

function syncClearButton() {
    const hasText = searchInput.value.length > 0;
    clearButton.hidden = !hasText;
    slashHint.hidden = hasText;
}

function clearSearch() {
    searchInput.value = "";
    filters.query = "";
    syncClearButton();
    searchInput.focus();
    syncUrl(false);
    refresh();
}

function clearFacets() {
    setDomain("all");
    searchInput.focus();
    syncUrl(true);
    refresh();
}

randomButton.addEventListener("click", pickRandom);
clearButton.addEventListener("click", clearSearch);

list.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "/") {
        event.preventDefault();
        searchInput.focus();
        return;
    }
    const target = event.target instanceof HTMLElement ? event.target : null;
    const focusedRow = target?.closest(".qrow");
    if (!focusedRow) return;
    const index = rowIndex(focusedRow);
    if (event.key === "ArrowDown") {
        event.preventDefault();
        select(index + 1);
    } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (index <= 0) searchInput.focus();
        else select(index - 1);
    }
});

document.addEventListener("keydown", (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target && list.contains(target)) return;
    if (target === searchInput) {
        if (event.key === "Escape") {
            event.preventDefault();
            if (searchInput.value) clearSearch();
            else searchInput.blur();
        } else if (event.key === "ArrowDown") {
            event.preventDefault();
            select(Math.max(rowIndex(selectedRow), 0));
        }
        return;
    }
    if (target?.matches("input, textarea, select, [contenteditable='true']")) {
        return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "/") {
        event.preventDefault();
        searchInput.focus();
    }
});

new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
        fillViewport();
    }
}).observe(sentinel);

const firstBlob = document.querySelector("[data-bank-first]");
if (firstBlob) {
    visible = JSON.parse(firstBlob.textContent!);
    rendered = visible.length;
}

applyUrlState();

fetchBankQuestions(page.dataset.trackSlug!).then(
    (data) => {
        questions = data.questions;
        loaded = true;
        resort();
        refresh();
    },
    () => {
        showState("questions unavailable", true);
        shownEl.textContent = "0";
        statusEl.textContent = "questions unavailable";
    },
);
