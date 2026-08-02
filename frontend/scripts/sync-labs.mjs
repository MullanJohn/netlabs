import {
    cpSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const frontendRoot = fileURLToPath(new URL("..", import.meta.url));
const source = resolve(
    process.env.LABS_SRC ?? join(frontendRoot, "..", "..", "labs"),
);
const contentDest = join(frontendRoot, "labs-content");
const publicDest = join(frontendRoot, "public", "labs");
const vendors = ["cisco", "arista"];
const SITE = "https://networklabs.sh";
const IMAGES_ZIP = "host-images.zip";

if (!existsSync(source)) {
    mkdirSync(contentDest, { recursive: true });
    console.warn(
        `sync-labs: source ${source} not found; labs catalog will use existing labs-content (set LABS_SRC to override)`,
    );
    process.exit(0);
}

function labDirs(vendorSrc) {
    return readdirSync(vendorSrc, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^\d{3}-/.test(entry.name))
        .map((entry) => entry.name)
        .sort();
}

function walk(dir, prefix = "") {
    const files = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) files.push(...walk(join(dir, entry.name), rel));
        else files.push(rel);
    }
    return files;
}

function pruneStale(dest, expected) {
    if (!existsSync(dest)) return;
    for (const entry of readdirSync(dest)) {
        if (!expected.has(entry)) {
            rmSync(join(dest, entry), { recursive: true });
        }
    }
}

function bundleEntries(dir, files, shipMarkdown) {
    return files.map((file) => [
        file,
        file.endsWith(".md")
            ? Buffer.from(
                  shipMarkdown(file, readFileSync(join(dir, file), "utf8")),
              )
            : readFileSync(join(dir, file)),
    ]);
}

function writeBundle(zipPath, root, entries) {
    if (entries.length === 0) return false;
    const bundle = {};
    for (const [file, data] of entries) {
        bundle[`${root}/${file}`] = data;
    }
    writeFileSync(zipPath, zipSync(bundle, { level: 6 }));
    return true;
}

function isSolutionFile(file) {
    return file === "ANSWER.md" || file.startsWith("configs-answer/");
}

const REPO_PATH = /(?<!restconf)\/data\/[\w./-]*/g;
const PARENT_LINK = /\]\(\.\.\/[^)]*\)/g;

function assertNone(label, text, pattern, problem) {
    const hits = text.match(pattern);
    if (hits) {
        throw new Error(
            `sync-labs: ${label} ships publicly and must not ${problem}: ${[...new Set(hits)].join(", ")}`,
        );
    }
}

function shipLabMarkdown(label, text) {
    const shipped = text
        .replace(
            /\[[^\]]*labs\/(cisco|arista)\/README\.md[^\]]*\]\((?:\/data\/labs\/(?:cisco|arista)|\.\.)\/README\.md\)/g,
            (_match, vendor) =>
                `[the ${vendor} labs setup guide](${SITE}/labs/${vendor}/setup/)`,
        )
        .replace(
            /\[[^\]]*\]\(\.\.\/\.\.\/README\.md\)/g,
            `[the host image bundle](${SITE}/labs/${IMAGES_ZIP})`,
        );
    assertNone(label, shipped, REPO_PATH, "reference repository paths");
    assertNone(label, shipped, PARENT_LINK, "link outside the lab directory");
    return shipped;
}

function shipImageMarkdown(label, text) {
    const shipped = text.replace(/\/data\/labs\/images\//g, "images/");
    assertNone(label, shipped, REPO_PATH, "reference repository paths");
    return shipped;
}

let labCount = 0;
let zipCount = 0;

for (const vendor of vendors) {
    const vendorSrc = join(source, vendor);
    if (!existsSync(vendorSrc)) {
        console.warn(`sync-labs: missing vendor dir ${vendorSrc}, skipping`);
        continue;
    }
    const slugs = labDirs(vendorSrc);
    const contentVendor = join(contentDest, vendor);
    const publicVendor = join(publicDest, vendor);
    pruneStale(contentVendor, new Set([...slugs, "README.md"]));
    pruneStale(publicVendor, new Set(slugs));
    mkdirSync(contentVendor, { recursive: true });

    const guide = join(vendorSrc, "README.md");
    if (existsSync(guide)) {
        assertNone(
            `${vendor}/README.md`,
            readFileSync(guide, "utf8"),
            REPO_PATH,
            "reference repository paths",
        );
        cpSync(guide, join(contentVendor, "README.md"));
    }

    for (const slug of slugs) {
        const labSrc = join(vendorSrc, slug);
        const labDest = join(contentVendor, slug);
        rmSync(labDest, { recursive: true, force: true });
        cpSync(labSrc, labDest, { recursive: true });

        const assetDir = join(publicVendor, slug);
        mkdirSync(assetDir, { recursive: true });

        const files = walk(labSrc);
        const entries = bundleEntries(labSrc, files, (file, text) =>
            shipLabMarkdown(`${vendor}/${slug}/${file}`, text),
        );
        const solutions = entries.filter(([file]) => isSolutionFile(file));
        const expected = new Set([`${slug}.zip`]);

        if (files.includes("topology.png")) {
            cpSync(join(labSrc, "topology.png"), join(assetDir, "topology.png"));
            expected.add("topology.png");
        }
        if (solutions.length > 0) {
            expected.add(`${slug}-solutions.zip`);
        }

        if (
            writeBundle(
                join(assetDir, `${slug}.zip`),
                slug,
                entries.filter(([file]) => !isSolutionFile(file)),
            )
        ) {
            zipCount += 1;
        }
        if (
            writeBundle(
                join(assetDir, `${slug}-solutions.zip`),
                slug,
                solutions,
            )
        ) {
            zipCount += 1;
        }
        pruneStale(assetDir, expected);
        labCount += 1;
    }
}

const imagesSrc = join(source, "images");
if (!existsSync(imagesSrc)) {
    throw new Error(`sync-labs: missing host image dir ${imagesSrc}`);
}
if (
    writeBundle(
        join(publicDest, IMAGES_ZIP),
        "images",
        bundleEntries(imagesSrc, walk(imagesSrc), (file, text) =>
            shipImageMarkdown(`images/${file}`, text),
        ),
    )
) {
    zipCount += 1;
}
pruneStale(publicDest, new Set([...vendors, IMAGES_ZIP]));

console.log(`sync-labs: ${labCount} labs synced, ${zipCount} bundles rebuilt`);
