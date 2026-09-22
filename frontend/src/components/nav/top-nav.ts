const nav = document.querySelector("nav.top")!;
const pane = document.querySelector(".editor-body");

const update = () => {
    const y = Math.max(window.scrollY, pane ? pane.scrollTop : 0);
    nav.classList.toggle("nav-collapsed", y > 24);
};

window.addEventListener("scroll", update, { passive: true });
pane?.addEventListener("scroll", update, { passive: true });
update();

const dropdowns = Array.from(
    document.querySelectorAll<HTMLElement>("[data-track-nav]"),
    (root) => ({
        root,
        trigger: root.querySelector<HTMLButtonElement>(".track-btn")!,
        menu: root.querySelector<HTMLElement>(".track-menu")!,
    }),
);
type Dropdown = (typeof dropdowns)[number];

const canHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
let outsideBound = false;
let hoverTimer = 0;

function reflect(d: Dropdown, open: boolean) {
    d.trigger.setAttribute("aria-expanded", String(open));
    d.menu.hidden = !open;
}

function onOutsidePress(event: PointerEvent) {
    const target = event.target as Node;
    if (!dropdowns.some((d) => d.root.contains(target))) closeAll();
}

function bindOutside(bound: boolean) {
    if (bound === outsideBound) return;
    outsideBound = bound;
    if (bound) document.addEventListener("pointerdown", onOutsidePress);
    else document.removeEventListener("pointerdown", onOutsidePress);
}

function openOnly(d: Dropdown) {
    for (const x of dropdowns) reflect(x, x === d);
    bindOutside(true);
}

function closeAll() {
    for (const d of dropdowns) reflect(d, false);
    bindOutside(false);
}

for (const d of dropdowns) {
    d.trigger.addEventListener("click", () => {
        if (d.menu.hidden) openOnly(d);
        else closeAll();
    });
    if (canHover) {
        d.root.addEventListener("mouseenter", () => {
            window.clearTimeout(hoverTimer);
            openOnly(d);
        });
        d.root.addEventListener("mouseleave", () => {
            hoverTimer = window.setTimeout(closeAll, 120);
        });
    }
    d.root.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !d.menu.hidden) {
            event.preventDefault();
            closeAll();
            d.trigger.focus();
        }
    });
    d.root.addEventListener("focusout", (event) => {
        if (!d.root.contains(event.relatedTarget as Node | null)) closeAll();
    });
}
