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

export type CompareVerdict = "agent_wins" | "fixed_wins" | "tie";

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

export interface SyncComparisonEntry {
  id: string;
  label: string;
  model: string;
  datasetVersion: string;
  split: string;
  budget: number;
  startedAt: string;
  casesCompared: number;
  fixedMeanComposite: number;
  agentMeanComposite: number;
  agentMinusFixed: number;
  agentWins: number;
  fixedWins: number;
  ties: number;
  verdict: CompareVerdict;
}

export interface SyncManifest {
  generatedAt: string;
  runs: SyncRunEntry[];
  comparisons: SyncComparisonEntry[];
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

interface RawComparisonSummary {
  meta?: {
    model?: string;
    datasetVersion?: string;
    split?: string;
    budget?: number;
    startedAt?: string;
  };
  casesTotal?: number;
  casesCompared?: number;
  fixedMeanComposite?: number;
  agentMeanComposite?: number;
  agentMinusFixed?: number;
  agentWins?: number;
  fixedWins?: number;
  ties?: number;
  verdict?: string;
}

interface DiscoveredRun {
  id: string;
  dir: string;
  summaryPath: string;
  summary: RawSummary;
}

interface DiscoveredComparison {
  id: string;
  comparisonPath: string;
  summary: RawComparisonSummary;
}

const CASE_ARTIFACT_FILES = new Set(["trace.json", "best.tsx", "best.png"]);
const ITER_PNG_PATTERN = /^iter-\d+\.png$/;

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function normalizeVerdict(raw: string | undefined): CompareVerdict {
  if (raw === "agent_wins" || raw === "fixed_wins" || raw === "tie") {
    return raw;
  }
  return "tie";
}

function compareByStartedAtNewestFirst(
  a: { id: string; startedAt: string | undefined },
  b: { id: string; startedAt: string | undefined },
): number {
  const timeA = Date.parse(a.startedAt ?? "");
  const timeB = Date.parse(b.startedAt ?? "");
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
    const emptyManifest: SyncManifest = { generatedAt, runs: [], comparisons: [] };
    writeFileSync(
      join(opts.outDir, "index.json"),
      `${JSON.stringify(emptyManifest, null, 2)}\n`,
      "utf8",
    );
    return emptyManifest;
  }

  const discoveredRuns: DiscoveredRun[] = [];
  const discoveredComparisons: DiscoveredComparison[] = [];
  const dirEntries = readdirSync(opts.resultsDir, { withFileTypes: true });
  for (const entry of dirEntries) {
    if (!entry.isDirectory()) continue;
    const runDir = join(opts.resultsDir, entry.name);

    const summaryPath = join(runDir, "summary.json");
    if (existsSync(summaryPath)) {
      try {
        const summary = readJsonFile<RawSummary>(summaryPath);
        discoveredRuns.push({
          id: entry.name,
          dir: runDir,
          summaryPath,
          summary,
        });
      } catch {
        // Skip unreadable or malformed summary.json directories.
      }
    }

    const comparisonPath = join(runDir, "comparison.json");
    if (existsSync(comparisonPath)) {
      try {
        const summary = readJsonFile<RawComparisonSummary>(comparisonPath);
        discoveredComparisons.push({
          id: entry.name,
          comparisonPath,
          summary,
        });
      } catch {
        // Skip unreadable or malformed comparison.json directories.
      }
    }
  }

  discoveredRuns.sort((a, b) =>
    compareByStartedAtNewestFirst(
      { id: a.id, startedAt: a.summary.meta?.startedAt },
      { id: b.id, startedAt: b.summary.meta?.startedAt },
    ),
  );
  discoveredComparisons.sort((a, b) =>
    compareByStartedAtNewestFirst(
      { id: a.id, startedAt: a.summary.meta?.startedAt },
      { id: b.id, startedAt: b.summary.meta?.startedAt },
    ),
  );

  const runs: SyncRunEntry[] = [];
  for (const run of discoveredRuns) {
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

  const comparisons: SyncComparisonEntry[] = [];
  for (const comp of discoveredComparisons) {
    const meta = comp.summary.meta ?? {};
    const model = meta.model ?? "unknown";
    const datasetVersion = meta.datasetVersion ?? "unknown";
    const split = meta.split ?? "dev";
    const budget = meta.budget ?? 1;
    const startedAt = meta.startedAt ?? "";
    const casesCompared = comp.summary.casesCompared ?? 0;
    const fixedMeanComposite = comp.summary.fixedMeanComposite ?? 0;
    const agentMeanComposite = comp.summary.agentMeanComposite ?? 0;
    const agentMinusFixed = comp.summary.agentMinusFixed ?? agentMeanComposite - fixedMeanComposite;
    const agentWins = comp.summary.agentWins ?? 0;
    const fixedWins = comp.summary.fixedWins ?? 0;
    const ties = comp.summary.ties ?? 0;
    const verdict = normalizeVerdict(comp.summary.verdict);

    const destCompDir = join(opts.outDir, "comparisons", comp.id);
    mkdirSync(destCompDir, { recursive: true });
    copyFileSync(comp.comparisonPath, join(destCompDir, "comparison.json"));

    comparisons.push({
      id: comp.id,
      label: `${model} · budget ${budget} (${casesCompared} cases)`,
      model,
      datasetVersion,
      split,
      budget,
      startedAt,
      casesCompared,
      fixedMeanComposite,
      agentMeanComposite,
      agentMinusFixed,
      agentWins,
      fixedWins,
      ties,
      verdict,
    });
  }

  const manifest: SyncManifest = { generatedAt, runs, comparisons };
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
    `Synced ${manifest.runs.length} FixpointBench run(s) and ${manifest.comparisons.length} A/B comparison(s) to apps/web/public/data/index.json`,
  );
}
