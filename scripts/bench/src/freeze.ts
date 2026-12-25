/**
 * pnpm bench:freeze [--dataset <version|dir>] [--seed <n>] [--resplit] [--force]
 *
 * Freezes a dataset version:
 *   1. assigns the split once: a stratified dev/heldout split (source × category × viewport,
 *      largest-remainder quotas, seeded shuffle; A1 §5 M4). A dataset that already has a manifest
 *      with heldout ids keeps its split unless `--resplit` is passed.
 *   2. writes `manifest.json`: version, createdAt, heldout ids and the sha256 of every file under
 *      cases/, refs/ and img/.
 * Refuses to split a dataset whose case count differs from the target (120) unless `--force`.
 * Run it again after any change (e.g. a review) to rehash; `bench:check-dataset` verifies it.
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
  stratifiedHeldout,
  TARGETS,
} from "./dataset.js";
import { repoRelative, resolveDatasetDir } from "./paths.js";

const { values } = parseArgs({
  options: {
    dataset: { type: "string" },
    seed: { type: "string", default: "20261207" },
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
const total = TARGETS.split.dev + TARGETS.split.heldout;

let heldout: string[];
if (previous?.heldout?.length && !values.resplit) {
  heldout = previous.heldout;
  console.error(`keeping the existing split (${heldout.length} heldout); --resplit to redo it`);
} else {
  if (cases.length !== total && !values.force) {
    console.error(`${cases.length} cases; the split needs ${total} (--force to split anyway)`);
    process.exit(1);
  }
  const n = Math.round((cases.length * TARGETS.split.heldout) / total);
  heldout = stratifiedHeldout(cases, n, Number(values.seed));
  console.error(`split: ${cases.length - n} dev / ${n} heldout (seed ${values.seed})`);
}

const held = new Set(heldout);
for (const c of cases) {
  const split = held.has(c.id) ? "heldout" : "dev";
  if (c.split !== split) {
    writeFileSync(join(dir, "cases", `${c.id}.json`), caseJson({ ...c, split }));
  }
}

const folder = dir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown";
const manifest: Manifest = {
  version: previous?.version ?? folder,
  createdAt: previous?.createdAt ?? new Date().toISOString().slice(0, 10),
  heldout: [...heldout].sort(),
  files: hashFiles(dir),
};
writeFileSync(manifestFile, `${JSON.stringify(ManifestSchema.parse(manifest), null, 2)}\n`);
console.error(`wrote ${repoRelative(manifestFile)} (${Object.keys(manifest.files).length} files)`);
