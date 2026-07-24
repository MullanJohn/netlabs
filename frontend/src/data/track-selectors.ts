export const selectorGroups = [
    { slug: "session", heading: "start a session" },
    { slug: "target", heading: "target a weak spot" },
] as const;

export const selectorCategories = [
    {
        slug: "mixed-reviews",
        label: "01",
        group: "session",
        name: "Mixed reviews",
        path: "/review",
        description: "Blueprint-weighted mixes from all six domains.",
        meta: "review view",
    },
    {
        slug: "exams",
        label: "02",
        group: "session",
        name: "Practice exams",
        path: "/exam",
        description: "Timed forms for pacing and readiness. Scored 0-1000.",
        meta: "exam view",
    },
    {
        slug: "skill-sets",
        label: "03",
        group: "target",
        name: "Skill sets",
        path: "/skill",
        description: "Repeatable exam moves, drilled for speed.",
        meta: "skill view",
    },
    {
        slug: "domain-quizzes",
        label: "04",
        group: "target",
        name: "Domain quizzes",
        path: "/by-domain",
        description: "One full domain per quiz.",
        meta: "domain view",
    },
    {
        slug: "section-quizzes",
        label: "05",
        group: "target",
        name: "Section quizzes",
        path: "/by-section",
        description: "One blueprint section per quiz.",
        meta: "section view",
    },
    {
        slug: "topic-quizzes",
        label: "06",
        group: "target",
        name: "Topic quizzes",
        path: "/by-topic",
        description: "Focused topics that cut across sections.",
        meta: "topic view",
    },
] as const;

export const vendors = {
    cisco: { slug: "cisco", label: "cisco" },
    arista: { slug: "arista", label: "arista" },
} as const;

export const trackSelectors = {
    ccna: {
        slug: "ccna",
        vendor: "cisco",
        name: "CCNA",
        switchName: "CCNA",
        switchMeta: "200-301",
        title: "ccna",
        quizzesDescription:
            "Quizzes across all six 200-301 domains, from network fundamentals through automation.",
        questionsDescription:
            "Every question in the 200-301 bank in one sortable list.",
        branch: "ccna/select",
        statusLabel: "ccna",
        startQuiz: "ccna-review-all-domains",
        domains: [
            { number: "1.0", name: "Network fundamentals", short: "fundamentals", share: "20%", width: 80 },
            { number: "2.0", name: "Network access", short: "access", share: "20%", width: 80 },
            { number: "3.0", name: "IP connectivity", short: "connectivity", share: "25%", width: 100 },
            { number: "4.0", name: "IP services", short: "services", share: "10%", width: 40 },
            { number: "5.0", name: "Security fundamentals", short: "security", share: "15%", width: 60 },
            { number: "6.0", name: "Automation and programmability", short: "automation", share: "10%", width: 40 },
        ],
    },
    "ccnp-encor": {
        slug: "ccnp-encor",
        vendor: "cisco",
        name: "CCNP ENCOR",
        switchName: "CCNP",
        switchMeta: "ENCOR 350-401",
        title: "ccnp",
        quizzesDescription:
            "Quizzes across all six ENCOR domains, from architecture through automation.",
        questionsDescription:
            "Every question in the ENCOR 350-401 bank in one sortable list.",
        branch: "ccnp/select",
        statusLabel: "ccnp encor",
        domains: [
            { number: "1.0", name: "Architecture", short: "architecture", share: "15%", width: 50 },
            { number: "2.0", name: "Virtualization", short: "virtualization", share: "10%", width: 33 },
            { number: "3.0", name: "Infrastructure", short: "infrastructure", share: "30%", width: 100 },
            { number: "4.0", name: "Network assurance", short: "assurance", share: "10%", width: 33 },
            { number: "5.0", name: "Security", short: "security", share: "20%", width: 67 },
            { number: "6.0", name: "Automation", short: "automation", share: "15%", width: 50 },
        ],
    },
} as const;

export type TrackSelector = (typeof trackSelectors)[keyof typeof trackSelectors];
export type SelectorCategory = (typeof selectorCategories)[number];
export type Vendor = (typeof vendors)[keyof typeof vendors];

export function tracksByVendor(): { vendor: Vendor; tracks: TrackSelector[] }[] {
    const tracks = Object.values(trackSelectors);
    return Object.values(vendors).map((vendor) => ({
        vendor,
        tracks: tracks.filter((track) => track.vendor === vendor.slug),
    }));
}
