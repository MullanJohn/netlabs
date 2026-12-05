import { COLS, ROWS, MASK, CENTROIDS } from "./grid";

const art = document.querySelector<HTMLPreElement>(".nf-art")!;
document.querySelector<HTMLAnchorElement>(".nf-fault a")!.href =
    `https://github.com/MullanJohn/netlabs/issues/new?title=${encodeURIComponent(`Broken link: ${location.pathname}`)}`;

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!reduced) {
    const SCRAM = "·:*+#";
    const RESC = "░▒▓#*+";
    const FINAL = "█";
    const CELL_LIFE = 240;
    const SWAP = 66;
    const STARTS = [100, 300, 500];

    const delay = new Float32Array(COLS * ROWS);
    let lastLock = 0;
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            const i = y * COLS + x;
            if (!MASK[i]) continue;
            let d = 0;
            for (let k = 1; k < CENTROIDS.length; k++) {
                if (Math.abs(x - CENTROIDS[k].x) < Math.abs(x - CENTROIDS[d].x))
                    d = k;
            }
            const dx = (x - CENTROIDS[d].x) * 0.5;
            const dy = y - CENTROIDS[d].y;
            delay[i] =
                STARTS[d] +
                Math.sqrt(dx * dx + dy * dy) * 92 +
                Math.random() * 160 -
                80;
            lastLock = Math.max(lastLock, delay[i] + CELL_LIFE + SWAP);
        }
    }

    const rowEls = Array.from(art.querySelectorAll<HTMLElement>(".r"));
    const prevRows: string[] = Array(ROWS).fill("");
    const vBuf = new Float32Array(COLS * ROWS);
    const resc = new Float32Array(COLS * ROWS);
    const t0 = performance.now();
    let settled = false;

    function render(ts: number) {
        const t = ts - t0;
        for (let y = 0; y < ROWS; y++) {
            let html = "";
            let run = "";
            let runCls = "";
            for (let x = 0; x < COLS; x++) {
                const i = y * COLS + x;
                let ch = "·";
                let cls = "";
                if (MASK[i]) {
                    const lt = t - delay[i];
                    if (lt < 0) {
                        ch = "·";
                    } else if (lt < CELL_LIFE) {
                        const step = Math.floor(lt / SWAP);
                        ch = SCRAM[step + ((x * 7 + y * 13 + step) % 2)];
                        cls = "m";
                    } else if (lt < CELL_LIFE + SWAP) {
                        ch = FINAL;
                        cls = "fl";
                    } else if (resc[i] > ts) {
                        ch = RESC[Math.floor(Math.random() * RESC.length)];
                        cls = "m";
                    } else if (resc[i] > 0 && ts - resc[i] < 70) {
                        ch = FINAL;
                        cls = "fl";
                    } else {
                        ch = FINAL;
                        cls = "on";
                    }
                } else {
                    const v = vBuf[i];
                    if (v > 0.04) {
                        const vi = Math.min(
                            SCRAM.length - 1,
                            Math.floor(v * v * SCRAM.length),
                        );
                        ch = SCRAM[vi];
                        cls = vi > 2 ? "m" : "";
                    }
                }
                if (cls !== runCls) {
                    if (run)
                        html += runCls
                            ? `<span class="${runCls}">${run}</span>`
                            : run;
                    run = "";
                    runCls = cls;
                }
                run += ch;
            }
            if (run)
                html += runCls ? `<span class="${runCls}">${run}</span>` : run;
            if (html !== prevRows[y]) {
                rowEls[y].innerHTML = html;
                prevRows[y] = html;
            }
        }
    }

    let lastFrame = -1;

    function tick(ts: number) {
        const t = ts - t0;
        const f = Math.floor(t / 33.33);
        if (f !== lastFrame) {
            lastFrame = f;
            render(ts);
        }
        if (t < lastLock + 60) {
            requestAnimationFrame(tick);
        } else {
            settled = true;
            render(ts);
        }
    }
    requestAnimationFrame(tick);

    let microId: number | null = null;
    function microTick(ts: number) {
        const f = Math.floor((ts - t0) / 33.33);
        if (f !== lastFrame) {
            lastFrame = f;
            let live = false;
            for (let i = 0; i < vBuf.length; i++) {
                vBuf[i] *= 0.88;
                if (vBuf[i] > 0.04) live = true;
                if (resc[i] > ts || (resc[i] > 0 && ts - resc[i] < 70))
                    live = true;
            }
            render(ts);
            if (!live) {
                microId = null;
                return;
            }
        }
        microId = requestAnimationFrame(microTick);
    }
    art.addEventListener("pointermove", (e) => {
        if (!settled) return;
        const rect = art.getBoundingClientRect();
        const cx = (e.clientX - rect.left) / (rect.width / COLS);
        const cy = (e.clientY - rect.top) / (rect.height / ROWS);
        const now = performance.now();
        const r = 4;
        const x0 = Math.max(0, Math.floor(cx - r));
        const x1 = Math.min(COLS - 1, Math.ceil(cx + r));
        const y0 = Math.max(0, Math.floor(cy - r / 2));
        const y1 = Math.min(ROWS - 1, Math.ceil(cy + r / 2));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = (x - cx) * 0.55;
                const dy = y - cy;
                const d = Math.sqrt(dx * dx + dy * dy);
                const i = y * COLS + x;
                if (MASK[i]) {
                    if (d < 1.6 && resc[i] < now)
                        resc[i] = now + 180 + Math.random() * 180;
                } else if (d < r * 0.55) {
                    vBuf[i] = Math.max(
                        vBuf[i],
                        Math.min(1, 1 - d / (r * 0.55)),
                    );
                }
            }
        }
        if (!microId) microId = requestAnimationFrame(microTick);
    });
}
