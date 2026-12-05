export interface BrowseState<K extends string> {
    facets: Record<string, string>;
    sort: K | `${K}-desc`;
    query: string;
}

interface BrowseView {
    count: number;
    chipCounts: ReadonlyMap<string, number>;
}

interface BrowseConfig<K extends string> {
    noun: string;
    sortKeys: readonly K[];
    apply(state: BrowseState<K>): BrowseView | null;
    ensureRendered?(index: number): void;
}

export function sortParts<K extends string>(
    sort: K | `${K}-desc`,
): { key: K; desc: boolean } {
    const desc = sort.endsWith("-desc");
    return { key: (desc ? sort.slice(0, -5) : sort) as K, desc };
}

export function sortValues(keys: readonly string[]): ReadonlySet<string> {
    return new Set(keys.flatMap((key) => [key, `${key}-desc`]));
}

export function tokenize(query: string): string[] {
    return query.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

type MatchRange = { start: number; end: number };

function matchRanges(text: string, tokens: readonly string[]): MatchRange[] {
    const lower = text.toLowerCase();
    if (lower.length !== text.length) return [];
    const found: MatchRange[] = [];
    for (const token of tokens) {
        let from = 0;
        while (true) {
            const at = lower.indexOf(token, from);
            if (at === -1) break;
            found.push({ start: at, end: at + token.length });
            from = at + 1;
        }
    }
    found.sort((a, b) => a.start - b.start || a.end - b.end);
    const merged: MatchRange[] = [];
    for (const range of found) {
        const last = merged[merged.length - 1];
        if (last && range.start <= last.end) {
            last.end = Math.max(last.end, range.end);
        } else {
            merged.push({ ...range });
        }
    }
    return merged;
}

const SNIPPET_LEAD = 24;
const SNIPPET_THRESHOLD = 40;

function snippetStart(text: string, firstMatch: number): number {
    if (firstMatch <= SNIPPET_THRESHOLD) return 0;
    let start = firstMatch - SNIPPET_LEAD;
    while (start < firstMatch && !/\s/.test(text[start - 1])) {
        start++;
    }
    return start;
}

export function highlight(
    el: HTMLElement,
    text: string,
    tokens: readonly string[],
    snippet = false,
): boolean {
    const ranges = matchRanges(text, tokens);
    if (ranges.length === 0) {
        el.textContent = text;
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
        if (from > cursor) fragment.append(display.slice(cursor, from));
        const mark = document.createElement("mark");
        mark.textContent = display.slice(from, to);
        fragment.append(mark);
        cursor = to;
    }
    if (cursor < display.length) fragment.append(display.slice(cursor));
    el.replaceChildren(fragment);
    return true;
}

function one<T extends Element>(selector: string): T {
    return document.querySelector<T>(selector)!;
}

export function setupBrowse<K extends string>(config: BrowseConfig<K>) {
    const list = one<HTMLElement>("[data-browse-list]");
    const shownEl = one<HTMLElement>("[data-browse-shown]");
    const chipRow = one<HTMLElement>("[data-browse-chips]");
    const selects = Array.from(
        document.querySelectorAll<HTMLSelectElement>("[data-browse-select]"),
    );
    const sortButtons = Array.from(
        document.querySelectorAll<HTMLButtonElement>("[data-browse-sort]"),
    );
    const searchInput = one<HTMLInputElement>("[data-browse-search]");
    const statusEl = one<HTMLElement>("[data-browse-status]");
    const randomButton = one<HTMLButtonElement>("[data-browse-random]");
    const clearButton = one<HTMLButtonElement>("[data-browse-clear]");
    const slashHint = one<HTMLElement>("[data-browse-slash]");

    const chipFacet = chipRow.dataset.browseChips!;
    const selectByFacet = new Map(
        selects.map((select) => [select.dataset.browseSelect!, select]),
    );
    const facetNames = [chipFacet, ...selectByFacet.keys()];
    const defaultSort = config.sortKeys[0];
    const sorts = sortValues(config.sortKeys);
    const state: BrowseState<K> = {
        facets: Object.fromEntries(facetNames.map((name) => [name, "all"])),
        sort: defaultSort,
        query: "",
    };
    let total = list.children.length;
    let selectedRow: HTMLElement | null = null;
    let statusTimer = 0;
    let failed = false;
    let urlTimer = 0;
    let searchFrame = 0;

    function rowIndex(row: Element | null): number {
        return Array.prototype.indexOf.call(list.children, row);
    }

    function setFacet(name: string, value: string) {
        state.facets[name] = value;
        const select = selectByFacet.get(name);
        if (select) {
            select.value = value;
            return;
        }
        for (const chip of chipRow.querySelectorAll<HTMLElement>(".chip-f")) {
            const active = chip.dataset.value === value;
            chip.classList.toggle("on", active);
            chip.setAttribute("aria-pressed", String(active));
        }
    }

    function params(): URLSearchParams {
        const out = new URLSearchParams();
        for (const name of facetNames) {
            if (state.facets[name] !== "all") out.set(name, state.facets[name]);
        }
        if (state.sort !== defaultSort) out.set("sort", state.sort);
        const query = state.query.trim();
        if (query) out.set("q", query);
        return out;
    }

    function syncUrl(push: boolean) {
        const encoded = params().toString();
        const url = encoded
            ? `${location.pathname}?${encoded}`
            : location.pathname;
        if (url === location.pathname + location.search) return;
        if (push) history.pushState(null, "", url);
        else history.replaceState(null, "", url);
    }

    function syncClearButton() {
        const hasText = searchInput.value.length > 0;
        clearButton.hidden = !hasText;
        slashHint.hidden = hasText;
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
        const query = state.query.trim();
        const shortQuery = query.length > 40 ? `${query.slice(0, 40)}…` : query;
        message.textContent = query
            ? `no results for "${shortQuery}"`
            : `no matching ${config.noun}`;
        wrap.append(message);
        if (query) wrap.append(actionButton("clear search", clearSearch));
        if (facetNames.some((name) => state.facets[name] !== "all")) {
            wrap.append(actionButton("clear filters", clearFacets));
        }
        list.replaceChildren(wrap);
    }

    function announceCount() {
        window.clearTimeout(statusTimer);
        statusTimer = window.setTimeout(() => {
            statusEl.textContent =
                total === 0
                    ? `no matching ${config.noun}`
                    : `${total} result${total === 1 ? "" : "s"}`;
        }, 500);
    }

    function showState(message: string, className: string) {
        total = 0;
        selectedRow = null;
        if (list.contains(document.activeElement)) searchInput.focus();
        const span = document.createElement("span");
        span.className = className;
        span.textContent = message;
        list.replaceChildren(span);
    }

    function fail(message: string) {
        failed = true;
        showState(message, "list-state err");
        shownEl.textContent = "0";
        window.clearTimeout(statusTimer);
        statusEl.textContent = message;
    }

    function refresh() {
        const hadListFocus = list.contains(document.activeElement);
        const previousIndex = rowIndex(selectedRow);
        const view = config.apply(state);
        if (!view) {
            if (!failed && params().toString()) {
                showState(`loading ${config.noun}...`, "list-state");
                shownEl.textContent = "…";
            }
            return;
        }
        total = view.count;
        selectedRow = null;
        if (total === 0) {
            showEmptyState();
            if (hadListFocus) searchInput.focus();
        } else if (hadListFocus) {
            select(previousIndex);
        } else {
            (list.children[0] as HTMLElement).tabIndex = 0;
        }
        shownEl.textContent = String(total);
        for (const chip of chipRow.querySelectorAll<HTMLElement>(".chip-f")) {
            const badge = chip.querySelector(".c");
            if (!badge) continue;
            badge.textContent = String(
                view.chipCounts.get(chip.dataset.value!) ?? 0,
            );
        }
        announceCount();
    }

    function select(index: number) {
        if (total === 0) return;
        const clamped = Math.min(Math.max(index, 0), total - 1);
        config.ensureRendered?.(clamped);
        if (selectedRow) selectedRow.tabIndex = -1;
        (list.children[0] as HTMLElement).tabIndex = -1;
        selectedRow = list.children[clamped] as HTMLElement;
        selectedRow.tabIndex = 0;
        selectedRow.focus({ preventScroll: true });
        selectedRow.scrollIntoView({ block: "nearest" });
    }

    function renderSortHeaders() {
        const { key, desc } = sortParts(state.sort);
        for (const button of sortButtons) {
            const active = button.dataset.browseSort === key;
            const arrow = button.querySelector("[data-browse-arrow]")!;
            const note = button.querySelector("[data-browse-note]")!;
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

    function setSort(button: HTMLButtonElement) {
        const key = button.dataset.browseSort as K;
        const current = sortParts(state.sort);
        state.sort = current.key === key && !current.desc ? `${key}-desc` : key;
        renderSortHeaders();
        syncUrl(true);
        refresh();
        const { desc } = sortParts(state.sort);
        const label = button.querySelector("[data-browse-label]")!.textContent;
        window.clearTimeout(statusTimer);
        statusEl.textContent = `${label}, sorted ${desc ? "descending" : "ascending"}`;
    }

    function clearSearch() {
        searchInput.value = "";
        state.query = "";
        syncClearButton();
        searchInput.focus();
        syncUrl(false);
        refresh();
    }

    function clearFacets() {
        for (const name of facetNames) setFacet(name, "all");
        searchInput.focus();
        syncUrl(true);
        refresh();
    }

    function applyUrlState() {
        const search = new URLSearchParams(location.search);
        for (const name of facetNames) {
            const value = search.get(name) ?? "all";
            const select = selectByFacet.get(name);
            const known = select
                ? Array.from(select.options).some(
                      (option) => option.value === value,
                  )
                : chipRow.querySelector(
                      `[data-value="${CSS.escape(value)}"]`,
                  ) !== null;
            setFacet(name, known ? value : "all");
        }
        const sortParam = search.get("sort") ?? defaultSort;
        state.sort = (
            sorts.has(sortParam) ? sortParam : defaultSort
        ) as BrowseState<K>["sort"];
        renderSortHeaders();
        state.query = search.get("q") ?? "";
        searchInput.value = state.query;
        syncClearButton();
        refresh();
    }

    chipRow.addEventListener("click", (event) => {
        const chip = (event.target as HTMLElement).closest<HTMLElement>(
            ".chip-f",
        );
        if (!chip) return;
        setFacet(chipFacet, chip.dataset.value!);
        syncUrl(true);
        refresh();
    });

    for (const [name, select] of selectByFacet) {
        select.addEventListener("change", () => {
            state.facets[name] = select.value;
            syncUrl(true);
            refresh();
        });
    }

    for (const button of sortButtons) {
        button.addEventListener("click", () => setSort(button));
    }

    searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        syncClearButton();
        window.clearTimeout(urlTimer);
        urlTimer = window.setTimeout(() => syncUrl(false), 300);
        cancelAnimationFrame(searchFrame);
        searchFrame = requestAnimationFrame(refresh);
    });

    randomButton.addEventListener("click", () => {
        if (total === 0) return;
        const index = Math.floor(Math.random() * total);
        config.ensureRendered?.(index);
        window.location.href = (list.children[index] as HTMLAnchorElement).href;
    });

    clearButton.addEventListener("click", clearSearch);

    window.addEventListener("popstate", applyUrlState);

    list.addEventListener("keydown", (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const row = (event.target as HTMLElement).closest("a");
        if (!row) return;
        const index = rowIndex(row);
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
        const target = event.target as HTMLElement;
        if (target === searchInput) {
            if (event.key === "Escape") {
                event.preventDefault();
                if (searchInput.value) clearSearch();
                else searchInput.blur();
            } else if (event.key === "ArrowDown") {
                event.preventDefault();
                select(rowIndex(selectedRow));
            }
            return;
        }
        if (
            target.matches("input, textarea, select, [contenteditable='true']")
        ) {
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "/") {
            event.preventDefault();
            searchInput.focus();
        }
    });

    applyUrlState();

    return { refresh, params, fail };
}
