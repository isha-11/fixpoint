import { existsSync, readdirSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type BenchmarkCase, BenchmarkCaseSchema } from "@fixpoint/graders";

export const REPO_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const DATASETS_DIR = join(REPO_ROOT, "evals", "datasets");
export const FIXTURES_DIR = join(REPO_ROOT, "evals", "fixtures");

/** Resolve a path the user typed, relative to where they ran `pnpm` (INIT_CWD). */
export function userPath(p: string): string {
  return isAbsolute(p) ? p : resolve(process.env.INIT_CWD ?? process.cwd(), p);
}

/** Repo-relative, forward slashes (for reports). */
export function repoRelative(p: string): string {
  return relative(REPO_ROOT, p).replaceAll("\\", "/");
}

const semver = (v: string) => v.replace(/^v/, "").split(".").map(Number);
function compareVersions(a: string, b: string): number {
  const [x, y] = [semver(a), semver(b)];
  for (let i = 0; i < 3; i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** `--dataset`: a version under evals/datasets (`v0.1.0`), a path, or the newest version. */
export function resolveDatasetDir(arg: string | undefined): string {
  if (arg) {
    const byVersion = join(DATASETS_DIR, arg);
    if (existsSync(byVersion)) return byVersion;
    const byPath = userPath(arg);
    if (existsSync(byPath)) return byPath;
    throw new Error(`dataset not found: ${arg}`);
  }
  const versions = existsSync(DATASETS_DIR)
    ? readdirSync(DATASETS_DIR).filter((d) => /^v\d+\.\d+\.\d+$/.test(d))
    : [];
  const newest = versions.sort(compareVersions).pop();
  if (!newest) throw new Error(`no dataset under ${repoRelative(DATASETS_DIR)}; pass --dataset`);
  return join(DATASETS_DIR, newest);
}

export interface LoadedCase {
  case: BenchmarkCase;
  datasetDir: string;
  datasetVersion: string;
  /** Reference (synthetic) or input (real) screenshot. */
  referencePng?: Buffer;
  colorScheme: "light" | "dark";
}

/**
 * Load `cases/<id>.json` from a dataset directory. Paths inside a case are relative to the
 * dataset directory. The dataset version is `manifest.json`'s `version`, else the folder name.
 */
export function loadCase(datasetDir: string, id: string): LoadedCase {
  if (!/^[\w-]+$/.test(id)) throw new Error(`invalid case id: ${id}`);
  const file = join(datasetDir, "cases", `${id}.json`);
  if (!existsSync(file)) throw new Error(`case not found: ${repoRelative(file)}`);
  const c = BenchmarkCaseSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const manifest = join(datasetDir, "manifest.json");
  const datasetVersion = existsSync(manifest)
    ? String((JSON.parse(readFileSync(manifest, "utf8")) as { version: unknown }).version)
    : (datasetDir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown");
  const image = c.reference?.screenshotPath ?? c.input.screenshotPath;
  let referencePng: Buffer | undefined;
  if (image) {
    const abs = join(datasetDir, image);
    if (!existsSync(abs)) throw new Error(`case ${id}: screenshot missing: ${repoRelative(abs)}`);
    referencePng = readFileSync(abs);
  }
  return {
    case: c,
    datasetDir,
    datasetVersion,
    ...(referencePng ? { referencePng } : {}),
    // The case contract has no colour-scheme field: "dark" cases render with the dark scheme.
    colorScheme: c.category === "dark" ? "dark" : "light",
  };
}
