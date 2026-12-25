/**
 * pnpm bench:freeze [--dataset <version|dir>] [--seed <n>] [--pin-dev <id1,id2,...>] [--resplit] [--force]
 *
 * Freezes a dataset version:
 *   1. assigns the split once: a stratified 40 dev / 80 heldout split (group-aware by app for
 *      real cases, stratified by category × viewport for synthetic cases; largest-remainder quotas,
 *      seeded shuffle). A dataset that already has a manifest with heldout ids keeps its split
 *      unless `--resplit` is passed.
 *   2. computes `smokeDev`: a fixed 8-case dev smoke set (1 per category).
 *   3. writes `manifest.json`: version, createdAt, seed, heldout ids, smokeDev ids, and the sha256
 *      of every file under cases/, refs/ and img/.
 * Refuses to split a dataset whose case count differs from the target (120) unless `--force`.
 * Run it again after any change (e.g. a review) to rehash.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  caseJson,
  hashFiles,
  loadCases,
  type Manifest,
  ManifestSchema,
  selectSmokeDev,
  stratifiedHeldout,
  TARGETS,
} from "./dataset.js";
import { repoRelative, resolveDatasetDir } from "./paths.js";

/** Default pinned dev case IDs for v0.1.0 (keeps gitea + uptime-kuma in dev). */
const V010_DEFAULT_PIN_DEV = ["real-0001", "real-0005"] as const;

const { values } = parseArgs({
  options: {
    dataset: { type: "string" },
    seed: { type: "string", default: "20261207" },
    "pin-dev": { type: "string" },
    resplit: { type: "boolean", default: false },
    force: { type: "boolean", default: false },
  },
});

const dir = resolveDatasetDir(values.dataset);
const { cases, problems } = loadCases(dir);
if (problems.length) {
  console.error(`fix the dataset first:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
const manifestFile = join(dir, "manifest.json");
const previous: Manifest | undefined = existsSync(manifestFile)
  ? ManifestSchema.parse(JSON.parse(readFileSync(manifestFile, "utf8")))
  : undefined;
const folder = dir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown";
const version = previous?.version ?? folder;
const total = TARGETS.split.dev + TARGETS.split.heldout;
const parsedSeed = Number(values.seed);

const pinnedDevIds = new Set<string>(
  values["pin-dev"] !== undefined
    ? values["pin-dev"]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : version === "v0.1.0"
      ? V010_DEFAULT_PIN_DEV
      : [],
);

let heldout: string[];
let seed: number;
if (previous?.heldout?.length && !values.resplit) {
  heldout = previous.heldout;
  seed = previous.seed ?? parsedSeed;
  console.error(`keeping the existing split (${heldout.length} heldout); --resplit to redo it`);
} else {
  if (cases.length !== total && !values.force) {
    console.error(`${cases.length} cases; the split needs ${total} (--force to split anyway)`);
    process.exit(1);
  }
  const n = Math.round((cases.length * TARGETS.split.heldout) / total);
  seed = parsedSeed;
  heldout = stratifiedHeldout(cases, n, seed, pinnedDevIds.size > 0 ? { pinnedDevIds } : undefined);
  console.error(
    `split: ${cases.length - heldout.length} dev / ${heldout.length} heldout (seed ${seed}${
      pinnedDevIds.size > 0 ? `, pinned dev: ${[...pinnedDevIds].join(",")}` : ""
    })`,
  );
}

const held = new Set(heldout);
for (const c of cases) {
  const split = held.has(c.id) ? "heldout" : "dev";
  if (c.split !== split) {
    writeFileSync(join(dir, "cases", `${c.id}.json`), caseJson({ ...c, split }));
  }
}

const smokeDev = selectSmokeDev(cases, held);
const devCases = cases.filter((c) => !held.has(c.id));
const heldoutCases = cases.filter((c) => held.has(c.id));
const devSyn = devCases.filter((c) => c.source === "synthetic").length;
const devReal = devCases.filter((c) => c.source === "real").length;
const heldSyn = heldoutCases.filter((c) => c.source === "synthetic").length;
const heldReal = heldoutCases.filter((c) => c.source === "real").length;

const manifest: Manifest = {
  version,
  createdAt: previous?.createdAt ?? new Date().toISOString().slice(0, 10),
  seed,
  heldout: [...heldout].sort(),
  smokeDev,
  files: hashFiles(dir),
};
writeFileSync(manifestFile, `${JSON.stringify(ManifestSchema.parse(manifest), null, 2)}\n`);

console.error(
  `summary: dev=${devCases.length} (${devSyn} synthetic + ${devReal} real) | heldout=${heldoutCases.length} (${heldSyn} synthetic + ${heldReal} real)`,
);
console.error(`smokeDev (${smokeDev.length}): ${smokeDev.join(", ")}`);
console.error(`wrote ${repoRelative(manifestFile)} (${Object.keys(manifest.files).length} files)`);
