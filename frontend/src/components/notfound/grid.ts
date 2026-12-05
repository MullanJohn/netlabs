export const COLS = 58;
export const ROWS = 13;

const FONT: Record<string, string[]> = {
    "4": [
        "     11 ",
        "    111 ",
        "   1111 ",
        "  11 11 ",
        " 11  11 ",
        "11   11 ",
        "11111111",
        "     11 ",
        "     11 ",
    ],
    "0": [
        " 111111 ",
        "11    11",
        "11    11",
        "11  1 11",
        "11 11 11",
        "11 1  11",
        "11    11",
        "11    11",
        " 111111 ",
    ],
};

const TEXT = "404";
const DIGIT_WIDTH = 16;
const DIGIT_GAP = 2;
const OX = 3;
const OY = 2;

export const MASK = new Uint8Array(COLS * ROWS);
export const CENTROIDS: { x: number; y: number }[] = [];

for (let i = 0; i < TEXT.length; i++) {
    const gx = OX + i * (DIGIT_WIDTH + DIGIT_GAP);
    CENTROIDS.push({ x: gx + DIGIT_WIDTH / 2, y: OY + 4.5 });
    const bitmap = FONT[TEXT[i]];
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 8; c++) {
            if (bitmap[r][c] === "1") {
                MASK[(OY + r) * COLS + gx + c * 2] = 1;
                MASK[(OY + r) * COLS + gx + c * 2 + 1] = 1;
            }
        }
    }
}

export function finalRows(): string[] {
    const rows: string[] = [];
    for (let y = 0; y < ROWS; y++) {
        let html = "";
        let run = "";
        let lit = false;
        for (let x = 0; x < COLS; x++) {
            const cell = MASK[y * COLS + x] === 1;
            if (cell !== lit) {
                html += lit ? `<span class="on">${run}</span>` : run;
                run = "";
                lit = cell;
            }
            run += cell ? "█" : "·";
        }
        html += lit ? `<span class="on">${run}</span>` : run;
        rows.push(html);
    }
    return rows;
}
