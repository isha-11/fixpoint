import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export interface SyncRunEntry {
  id: string;
  label: string;
  model: string;
  datasetVersion: string;
  split: string;
  maxIterations: number;
  renderMode: string;
  startedAt: string;
  casesTotal: number;
  casesSucceeded: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  meanDelta: number;
  improvedCount: number;
}

export interface SyncManifest {
  generatedAt: string;
  runs: SyncRunEntry[];
}

export interface SyncOptions {
  resultsDir: string;
  datasetsDir: string;
  outDir: string;
}

interface RawSummary {
  meta?: {
    model?: string;
    datasetVersion?: string;
    split?: string;
    maxIterations?: number;
    renderMode?: string;
    startedAt?: string;
  };
  casesTotal?: number;
  casesSucceeded?: number;
  meanInitialComposite?: number;
  meanBestComposite?: number;
  meanDelta?: number;
  improvedCount?: number;
}

interface DiscoveredRun {
  id: string;
  dir: string;
  summaryPath: string;
  summary: RawSummary;
}

const CASE_ARTIFACT_FILES = new Set(["trace.json", "best.tsx", "best.png"]);
const ITER_PNG_PATTERN = /^iter-\d+\.png$/;

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function compareRunsNewestFirst(a: DiscoveredRun, b: DiscoveredRun): number {
  const timeA = Date.parse(a.summary.meta?.startedAt ?? "");
  const timeB = Date.parse(b.summary.meta?.startedAt ?? "");
  const validA = Number.isFinite(timeA);
  const validB = Number.isFinite(timeB);

  if (validA && validB && timeA !== timeB) {
    return timeB - timeA;
  }
  if (validA !== validB) {
    return validB ? 1 : -1;
  }
  return b.id.localeCompare(a.id);
}

function copyCaseArtifacts(
  srcCaseDir: string,
  destCaseDir: string,
  refPngPath: string | undefined,
): void {
  mkdirSync(destCaseDir, { recursive: true });

  const entries = readdirSync(srcCaseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (CASE_ARTIFACT_FILES.has(entry.name) || ITER_PNG_PATTERN.test(entry.name)) {
      copyFileSync(join(srcCaseDir, entry.name), join(destCaseDir, entry.name));
    }
  }

  if (refPngPath && existsSync(refPngPath)) {
    copyFileSync(refPngPath, join(destCaseDir, "ref.png"));
  }
}

export function syncResultsData(opts: SyncOptions): SyncManifest {
  const generatedAt = new Date().toISOString();

  rmSync(opts.outDir, { recursive: true, force: true });
  mkdirSync(opts.outDir, { recursive: true });

  if (!existsSync(opts.resultsDir)) {
    const emptyManifest: SyncManifest = { generatedAt, runs: [] };
    writeFileSync(
      join(opts.outDir, "index.json"),
      `${JSON.stringify(emptyManifest, null, 2)}\n`,
      "utf8",
    );
    return emptyManifest;
  }

  const discovered: DiscoveredRun[] = [];
  const dirEntries = readdirSync(opts.resultsDir, { withFileTypes: true });
  for (const entry of dirEntries) {
    if (!entry.isDirectory()) continue;
    const runDir = join(opts.resultsDir, entry.name);
    const summaryPath = join(runDir, "summary.json");
    if (!existsSync(summaryPath)) continue;

    try {
      const summary = readJsonFile<RawSummary>(summaryPath);
      discovered.push({
        id: entry.name,
        dir: runDir,
        summaryPath,
        summary,
      });
    } catch {
      // Skip unreadable or malformed summary.json directories.
    }
  }

  discovered.sort(compareRunsNewestFirst);

  const runs: SyncRunEntry[] = [];
  for (const run of discovered) {
    const meta = run.summary.meta ?? {};
    const model = meta.model ?? "unknown";
    const datasetVersion = meta.datasetVersion ?? "unknown";
    const split = meta.split ?? "dev";
    const maxIterations = meta.maxIterations ?? 1;
    const renderMode = meta.renderMode ?? "docker";
    const startedAt = meta.startedAt ?? "";
    const casesTotal = run.summary.casesTotal ?? 0;
    const casesSucceeded = run.summary.casesSucceeded ?? 0;
    const meanInitialComposite = run.summary.meanInitialComposite ?? 0;
    const meanBestComposite = run.summary.meanBestComposite ?? 0;
    const meanDelta = run.summary.meanDelta ?? meanBestComposite - meanInitialComposite;
    const improvedCount = run.summary.improvedCount ?? 0;

    const destRunDir = join(opts.outDir, "runs", run.id);
    mkdirSync(destRunDir, { recursive: true });
    copyFileSync(run.summaryPath, join(destRunDir, "summary.json"));

    const srcCasesDir = join(run.dir, "cases");
    if (existsSync(srcCasesDir)) {
      const caseEntries = readdirSync(srcCasesDir, { withFileTypes: true });
      for (const caseEntry of caseEntries) {
        if (!caseEntry.isDirectory()) continue;
        const caseId = caseEntry.name;
        const srcCaseDir = join(srcCasesDir, caseId);
        const destCaseDir = join(destRunDir, "cases", caseId);
        const refPngPath =
          datasetVersion !== "unknown"
            ? join(opts.datasetsDir, datasetVersion, "img", `${caseId}.png`)
            : undefined;
        copyCaseArtifacts(srcCaseDir, destCaseDir, refPngPath);
      }
    }

    runs.push({
      id: run.id,
      label: `${model} · ${split} (${casesSucceeded}/${casesTotal})`,
      model,
      datasetVersion,
      split,
      maxIterations,
      renderMode,
      startedAt,
      casesTotal,
      casesSucceeded,
      meanInitialComposite,
      meanBestComposite,
      meanDelta,
      improvedCount,
    });
  }

  const manifest: SyncManifest = { generatedAt, runs };
  writeFileSync(join(opts.outDir, "index.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return manifest;
}

const isMain =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  const webDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const repoRoot = resolve(webDir, "..", "..");
  const manifest = syncResultsData({
    resultsDir: join(repoRoot, "evals", "results"),
    datasetsDir: join(repoRoot, "evals", "datasets"),
    outDir: join(webDir, "public", "data"),
  });
  console.log(
    `Synced ${manifest.runs.length} FixpointBench run(s) to apps/web/public/data/index.json`,
  );
}
