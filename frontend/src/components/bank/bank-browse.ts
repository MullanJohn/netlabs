import { fetchBankQuestions } from "../../data/bank-client";
import { questionTypeShort } from "../../quiz/session/labels";
import { highlight, setupBrowse, tokenize } from "../browse/browse-list";
import {
    BANK_SORT_KEYS,
    boostIdMatches,
    buildSearchIndex,
    computeBankView,
    sortQuestions,
    type BankSort,
    type BankSortKey,
} from "./bank-list";
import type { BankQuestion } from "../../data/bank-types";

const CHUNK = 100;

const page = document.querySelector<HTMLElement>("[data-bank-page]")!;
const list = document.querySelector<HTMLElement>("[data-browse-list]")!;
const sentinel = document.querySelector<HTMLElement>("[data-bank-sentinel]")!;

const topicTitles = new Map<string, string>(
    Object.entries(
        JSON.parse(
            document.querySelector("[data-bank-topics]")!.textContent!,
        ) as Record<string, string>,
    ),
);

let questions: BankQuestion[] | null = null;
let sorted: BankQuestion[] = [];
let sortedBy: BankSort | null = null;
let visible: readonly BankQuestion[] = [];
let searchIndex: ReadonlyMap<string, string> = new Map();
let rendered = list.children.length;
let queryTokens: string[] = [];

function practiceHref(question: BankQuestion): string {
    const params = browse.params();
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
    highlight(num, question.id, queryTokens);

    const stem = buildCell("qstem");
    highlight(stem, question.stem, queryTokens, true);

    const topic = buildCell("qtopic");
    const title = topicTitles.get(question.sub_topic_id) ?? "";
    topic.title = title;
    const idMarked = highlight(topic, question.sub_topic_id, queryTokens);
    if (!idMarked && title) {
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
    while (
        rendered < visible.length &&
        sentinel.getBoundingClientRect().top <= window.innerHeight
    ) {
        renderMore();
    }
}

const browse = setupBrowse<BankSortKey>({
    noun: "questions",
    sortKeys: BANK_SORT_KEYS,
    apply(state) {
        if (!questions) return null;
        if (state.sort !== sortedBy) {
            sorted = sortQuestions(questions, state.sort);
            sortedBy = state.sort;
        }
        queryTokens = tokenize(state.query);
        if (queryTokens.length > 0 && searchIndex.size === 0) {
            searchIndex = buildSearchIndex(questions, topicTitles);
        }
        const view = computeBankView(
            sorted,
            { domain: state.facets.domain, query: state.query },
            searchIndex,
        );
        visible = boostIdMatches(view.visible, state.query);
        rendered = 0;
        list.replaceChildren();
        renderMore();
        fillViewport();
        return { count: visible.length, chipCounts: view.domainCounts };
    },
    ensureRendered(index) {
        while (rendered <= index) renderMore();
    },
});

new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
        fillViewport();
    }
}).observe(sentinel);

fetchBankQuestions(page.dataset.trackSlug!).then(
    (data) => {
        questions = data.questions;
        browse.refresh();
    },
    () => browse.fail("questions unavailable"),
);
