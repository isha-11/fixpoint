/**
 * pnpm bench:run --model <provider:modelId> [options]
 *
 * Lightweight, free-tier-friendly FixpointBench runner.
 * Runs `@fixpoint/workflow` + `@fixpoint/providers` sequentially over a slice of
 * FixpointBench (`evals/datasets/vX.Y.Z`), saves per-case artifacts and screenshots
 * under `<out>/cases/<caseId>/`, writes `<out>/summary.json`, and prints a 1-shot
 * vs. repair-loop comparison.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  type BenchmarkCase,
  createGrader,
  GRADER_VERSION,
  type GradeReport,
  WEIGHTED_GRADERS,
  type WeightedGrader,
} from "@fixpoint/graders";
import {
  BudgetExceededError,
  createProviderRegistry,
  PaidReferenceDisabledError,
  type ProviderRegistry,
} from "@fixpoint/providers";
import {
  createProviderCaller,
  type ModelCaller,
  runWorkflow,
  type StoppedReason,
  type WorkflowInput,
  type WorkflowStrategy,
  type WorkflowTokenUsage,
} from "@fixpoint/workflow";
import type { BenchRunArgs, BenchSource, BenchSplit } from "./bench-types.js";
import { CATEGORIES, type Category, loadCases, loadSmokeDevIds } from "./dataset.js";
import { compiledAndRendered, exclusionReason, graderPass } from "./metrics.js";
import {
  assertDoesNotExist,
  DEFAULT_BOOTSTRAP_SAMPLES,
  DEFAULT_BOOTSTRAP_SEED,
  DEFAULT_PAIRED_TEMPERATURE,
  repeatDirName,
  runPairedBenchmark,
} from "./paired.js";
import { loadCase, REPO_ROOT, repoRelative, resolveDatasetDir, userPath } from "./paths.js";
import { collectRunProvenance, requireDockerDigest } from "./provenance.js";

const DEFAULT_SPLIT = "dev" as const;
const DEFAULT_MAX_ITERATIONS = 3;
const DEFAULT_STRATEGY: WorkflowStrategy = "repair";
const DEFAULT_TARGET_SCORE = 0.98;
const DEFAULT_DELAY_MS = 0;

export const UNOFFICIAL_WARNING =
  "Warning: --local renders use host fonts and no sandbox; results are marked official=false and are not benchmark results.";

export type { BenchRunArgs, BenchSource, BenchSplit } from "./bench-types.js";

export interface SelectCasesOptions {
  split: BenchSplit;
  final: boolean;
  category?: Category;
  source?: BenchSource;
  caseIds?: readonly string[];
  limit?: number;
}

export interface BenchRunMeta {
  model: string;
  datasetVersion: string;
  split: BenchSplit;
  final: boolean;
  maxIterations: number;
  strategy: WorkflowStrategy;
  temperature?: number;
  targetScore: number;
  renderMode: "docker" | "local";
  /** Only Docker renders (pinned fonts, sandbox) count as benchmark results; `--local` runs are dev-only. */
  official: boolean;
  graderVersion: string;
  supportsVision: boolean;
  delayMs: number;
  startedAt: string;
  finishedAt: string;
  paidSpendUsd?: number;
  gitCommit?: string;
  gitDirty?: boolean;
  gitDirtyFiles?: string[];
  dockerImage?: string | null;
  dockerImageDigest?: string | null;
  repeats?: number;
}

export type GraderScores = Partial<Record<WeightedGrader, number | null>>;

export interface GraderDelta {
  /** Cases where the grader was applicable on both the initial and best candidate. */
  count: number;
  meanInitial: number;
  meanBest: number;
  meanDelta: number;
}

export interface GraderDeltaExclusion {
  included: number;
  excluded: number;
  excludedByReason: { reason: string; count: number }[];
}

export interface BenchCaseSuccess {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  status: "ok";
  initialComposite: number;
  bestComposite: number;
  /** Composite of the final iteration: what an unselected loop would return. */
  lastComposite?: number;
  delta: number;
  bestIteration: number;
  iterations: number;
  stoppedReason: StoppedReason;
  initialGatedBy?: string;
  bestGatedBy?: string;
  initialGraders?: GraderScores;
  bestGraders?: GraderScores;
  initialCompiled?: boolean;
  initialRendered?: boolean;
  bestCompiled?: boolean;
  bestRendered?: boolean;
  usage: WorkflowTokenUsage;
  durationMs: number;
  repeat?: number;
}

export interface BenchCaseError {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  status: "error";
  error: string;
  durationMs: number;
  repeat?: number;
}

export type BenchCaseOutcome = BenchCaseSuccess | BenchCaseError;

export interface CategorySummary {
  count: number;
  succeeded: number;
  failed: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  meanDelta: number;
}

export interface BenchRunSummary {
  meta: BenchRunMeta;
  casesTotal: number;
  casesSucceeded: number;
  casesFailed: number;
  meanInitialComposite: number;
  meanBestComposite: number;
  /** Mean final-iteration composite over cases that report it; `best - last` is the selection effect. */
  meanLastComposite?: number;
  meanDelta: number;
  improvedCount: number;
  targetReachedCount: number;
  /** Initial-vs-best change per weighted grader, so composite gains can be attributed. */
  graderDeltas: Partial<Record<WeightedGrader, GraderDelta>>;
  /** Failed drafts are excluded from per-grader changes; this records how many and why. */
  graderDeltaExclusions?: GraderDeltaExclusion;
  byCategory: Partial<Record<Category, CategorySummary>>;
  totalUsage: WorkflowTokenUsage;
  totalDurationMs: number;
  cases: readonly BenchCaseOutcome[];
}

export const BENCH_RUN_USAGE = `Usage: pnpm bench:run --model <provider:modelId> [options]

Options:
  --model <provider:modelId>   Pinned model spec (required; benchmark mode)
  --dataset <version|path>     Dataset version or directory (default: newest in evals/datasets)
  --split <dev|heldout|all>    Dataset split to run (default: dev)
  --final                      Required to run heldout cases (--split heldout|all or heldout IDs)
  --category <cat>             Filter by category (${CATEGORIES.join("|")})
  --source <synthetic|real>    Filter by case source
  --cases <id1,id2,...>        Explicit comma-separated case IDs
  --smoke                      Run the fixed 8-case dev smoke set from manifest.json
  --limit <N>                  Positive integer cap on number of cases to run
  --max-iterations <N>         Maximum iterations >= 1 (default: 3)
  --strategy <repair|resample> repair = grader feedback loop; resample = no-feedback best-of-N control (default: repair)
  --temperature <0..2>         Sampling temperature (default: 0; paired mode defaults to 0.8 for both arms)
  --paired                     Run repair and resample from one shared first draft
  --repeats <N>                Independent repeats per case (default: 1); each repeat is stored separately
  --bootstrap-seed <N>         Seed for the paired case bootstrap (default: 20261225)
  --bootstrap-samples <N>      Paired bootstrap resamples (default: 2000)
  --target-score <0..1>        Early-stop target composite score (default: 0.98)
  --delay-ms <N>               Pause in milliseconds between cases and repeats >= 0 (default: 0)
  --local                      Use local host Chromium render mode instead of Docker (dev only: results are marked unofficial)
  --no-vision                  Disable image inputs for text-only models
  --out <dir>                  Output directory (default: evals/results/<timestamp>-<model>)
  -h, --help                   Show this help message
`;

function parseSplit(raw: string): BenchSplit {
  if (raw === "dev" || raw === "heldout" || raw === "all") {
    return raw;
  }
  throw new Error(`Invalid --split "${raw}": expected "dev", "heldout", or "all".`);
}

function parseCategory(raw: string): Category {
  if ((CATEGORIES as readonly string[]).includes(raw)) {
    return raw as Category;
  }
  throw new Error(`Invalid --category "${raw}": expected one of ${CATEGORIES.join(", ")}.`);
}

function parseSource(raw: string): BenchSource {
  if (raw === "synthetic" || raw === "real") {
    return raw;
  }
  throw new Error(`Invalid --source "${raw}": expected "synthetic" or "real".`);
}

function parsePositiveInt(flag: string, raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid ${flag} "${raw}": expected an integer >= 1.`);
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Invalid ${flag} "${raw}": expected an integer >= 1.`);
  }
  return value;
}

function parseNonNegativeInt(flag: string, raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid ${flag} "${raw}": expected an integer >= 0.`);
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid ${flag} "${raw}": expected an integer >= 0.`);
  }
  return value;
}

function parseTargetScore(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error(`Invalid --target-score "${raw}": expected a number in [0, 1].`);
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Invalid --target-score "${raw}": expected a number in [0, 1].`);
  }
  return value;
}

export function parseStrategy(raw: string): WorkflowStrategy {
  if (raw === "repair" || raw === "resample") {
    return raw;
  }
  throw new Error(`Invalid --strategy "${raw}": expected "repair" or "resample".`);
}

export function parseTemperature(raw: string): number {
  const trimmed = raw.trim();
  const value = Number(trimmed);
  if (trimmed.length === 0 || !Number.isFinite(value) || value < 0 || value > 2) {
    throw new Error(`Invalid --temperature "${raw}": expected a number in [0, 2].`);
  }
  return value;
}

export function graderScores(report: GradeReport): GraderScores {
  const scores: GraderScores = {};
  for (const id of WEIGHTED_GRADERS) {
    const result = report.results.find((r) => r.grader === id);
    if (result) scores[id] = result.applicable ? result.score : null;
  }
  return scores;
}

function parseCaseIds(raw: string): string[] {
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (ids.length === 0) {
    throw new Error(`Invalid --cases "${raw}": provide at least one case ID.`);
  }
  return ids;
}

/** Caller used by the bench CLI. Temperature comes from parsed `--temperature` / paired defaults. */
export function createCallerForBenchRun(
  args: BenchRunArgs,
  registry: ProviderRegistry,
): ModelCaller {
  return createProviderCaller({
    specs: [args.model],
    mode: "benchmark",
    registry,
    ...(args.temperature !== undefined ? { temperature: args.temperature } : {}),
  });
}

export function parseBenchRunArgs(argv: string[]): BenchRunArgs {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      model: { type: "string" },
      dataset: { type: "string" },
      split: { type: "string", default: DEFAULT_SPLIT },
      final: { type: "boolean", default: false },
      category: { type: "string" },
      source: { type: "string" },
      cases: { type: "string" },
      smoke: { type: "boolean", default: false },
      limit: { type: "string" },
      "max-iterations": { type: "string", default: String(DEFAULT_MAX_ITERATIONS) },
      strategy: { type: "string", default: DEFAULT_STRATEGY },
      temperature: { type: "string" },
      paired: { type: "boolean", default: false },
      repeats: { type: "string", default: "1" },
      "bootstrap-seed": { type: "string", default: String(DEFAULT_BOOTSTRAP_SEED) },
      "bootstrap-samples": { type: "string", default: String(DEFAULT_BOOTSTRAP_SAMPLES) },
      "target-score": { type: "string", default: String(DEFAULT_TARGET_SCORE) },
      "delay-ms": { type: "string", default: String(DEFAULT_DELAY_MS) },
      local: { type: "boolean", default: false },
      "no-vision": { type: "boolean", default: false },
      out: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    return {
      help: true,
      model: "",
      split: DEFAULT_SPLIT,
      final: false,
      smoke: false,
      maxIterations: DEFAULT_MAX_ITERATIONS,
      strategy: DEFAULT_STRATEGY,
      targetScore: DEFAULT_TARGET_SCORE,
      delayMs: DEFAULT_DELAY_MS,
      local: false,
      supportsVision: true,
      paired: false,
      repeats: 1,
      bootstrapSeed: DEFAULT_BOOTSTRAP_SEED,
      bootstrapSamples: DEFAULT_BOOTSTRAP_SAMPLES,
    };
  }

  const model = values.model?.trim() ?? "";
  if (model.length === 0) {
    throw new Error("Missing required --model <provider:modelId> flag.");
  }

  const split = parseSplit(values.split);
  const category = values.category !== undefined ? parseCategory(values.category) : undefined;
  const source = values.source !== undefined ? parseSource(values.source) : undefined;
  const caseIds = values.cases !== undefined ? parseCaseIds(values.cases) : undefined;
  if (values.smoke && caseIds !== undefined) {
    throw new Error("Cannot combine --smoke with --cases.");
  }
  const limit = values.limit !== undefined ? parsePositiveInt("--limit", values.limit) : undefined;
  const maxIterations = parsePositiveInt("--max-iterations", values["max-iterations"]);
  const strategy = parseStrategy(values.strategy);
  const paired = values.paired;
  const repeats = parsePositiveInt("--repeats", values.repeats);
  const bootstrapSeed = parseNonNegativeInt("--bootstrap-seed", values["bootstrap-seed"]);
  const bootstrapSamples = parsePositiveInt("--bootstrap-samples", values["bootstrap-samples"]);
  const temperature =
    values.temperature !== undefined
      ? parseTemperature(values.temperature)
      : paired
        ? DEFAULT_PAIRED_TEMPERATURE
        : undefined;
  const targetScore = parseTargetScore(values["target-score"]);
  const delayMs = parseNonNegativeInt("--delay-ms", values["delay-ms"]);
  const dataset = values.dataset?.trim();
  const out = values.out?.trim();

  return {
    help: false,
    model,
    ...(dataset ? { dataset } : {}),
    split,
    final: values.final,
    ...(category !== undefined ? { category } : {}),
    ...(source !== undefined ? { source } : {}),
    ...(caseIds !== undefined ? { caseIds } : {}),
    smoke: values.smoke,
    ...(limit !== undefined ? { limit } : {}),
    maxIterations,
    strategy,
    ...(temperature !== undefined ? { temperature } : {}),
    targetScore,
    delayMs,
    local: values.local,
    supportsVision: !values["no-vision"],
    paired,
    repeats,
    bootstrapSeed,
    bootstrapSamples,
    ...(out ? { out } : {}),
  };
}

export function selectCases(
  allCases: readonly BenchmarkCase[],
  opts: SelectCasesOptions,
): BenchmarkCase[] {
  if ((opts.split === "heldout" || opts.split === "all") && !opts.final) {
    throw new Error(
      `Refusing to run heldout cases (--split ${opts.split}) without --final. Pass --final only for final evaluation.`,
    );
  }

  if (opts.caseIds && opts.caseIds.length > 0) {
    const byId = new Map(allCases.map((c) => [c.id, c] as const));
    const missing: string[] = [];
    const seen = new Set<string>();
    const selected: BenchmarkCase[] = [];

    for (const id of opts.caseIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const found = byId.get(id);
      if (!found) {
        missing.push(id);
        continue;
      }
      if (found.split === "heldout" && !opts.final) {
        throw new Error(
          `Refusing to run heldout case "${found.id}" without --final. Pass --final only for final evaluation.`,
        );
      }
      selected.push(found);
    }

    if (missing.length > 0) {
      throw new Error(`Unknown case ID(s): ${missing.join(", ")}.`);
    }

    return opts.limit !== undefined ? selected.slice(0, opts.limit) : selected;
  }

  const filtered = allCases
    .filter((c) => opts.split === "all" || c.split === opts.split)
    .filter((c) => opts.category === undefined || c.category === opts.category)
    .filter((c) => opts.source === undefined || c.source === opts.source)
    .sort((a, b) => a.id.localeCompare(b.id));

  return opts.limit !== undefined ? filtered.slice(0, opts.limit) : filtered;
}

export function summarizeRun(
  meta: BenchRunMeta,
  caseResults: readonly BenchCaseOutcome[],
): BenchRunSummary {
  const succeeded = caseResults.filter((r): r is BenchCaseSuccess => r.status === "ok");
  const failed = caseResults.filter((r): r is BenchCaseError => r.status === "error");

  const meanInitialComposite =
    succeeded.length > 0
      ? succeeded.reduce((sum, r) => sum + r.initialComposite, 0) / succeeded.length
      : 0;
  const meanBestComposite =
    succeeded.length > 0
      ? succeeded.reduce((sum, r) => sum + r.bestComposite, 0) / succeeded.length
      : 0;
  const meanDelta = meanBestComposite - meanInitialComposite;
  const withLast = succeeded.filter((r) => r.lastComposite !== undefined);
  const meanLastComposite =
    withLast.length > 0
      ? withLast.reduce((sum, r) => sum + (r.lastComposite ?? 0), 0) / withLast.length
      : undefined;
  const improvedCount = succeeded.filter((r) => r.bestComposite > r.initialComposite).length;

  const graderDeltas: Partial<Record<WeightedGrader, GraderDelta>> = {};
  const excludedByReason = new Map<string, number>();
  let graderIncluded = 0;
  let graderExcluded = 0;
  const eligibilityKnown = succeeded.some(
    (r) => r.initialCompiled !== undefined || r.bestCompiled !== undefined,
  );
  for (const r of succeeded) {
    if (eligibilityKnown) {
      const reason = exclusionReason(
        {
          compiled: r.initialCompiled === true,
          rendered: r.initialRendered === true,
        },
        {
          compiled: r.bestCompiled === true,
          rendered: r.bestRendered === true,
        },
      );
      if (reason) {
        graderExcluded++;
        excludedByReason.set(reason, (excludedByReason.get(reason) ?? 0) + 1);
        continue;
      }
    }
    graderIncluded++;
  }
  for (const id of WEIGHTED_GRADERS) {
    let count = 0;
    let sumInitial = 0;
    let sumBest = 0;
    for (const r of succeeded) {
      if (eligibilityKnown) {
        const eligible =
          compiledAndRendered({
            compiled: r.initialCompiled === true,
            rendered: r.initialRendered === true,
          }) &&
          compiledAndRendered({
            compiled: r.bestCompiled === true,
            rendered: r.bestRendered === true,
          });
        if (!eligible) continue;
      }
      const initial = r.initialGraders?.[id];
      const best = r.bestGraders?.[id];
      if (typeof initial !== "number" || typeof best !== "number") continue;
      count++;
      sumInitial += initial;
      sumBest += best;
    }
    if (count === 0) continue;
    graderDeltas[id] = {
      count,
      meanInitial: sumInitial / count,
      meanBest: sumBest / count,
      meanDelta: (sumBest - sumInitial) / count,
    };
  }
  const graderDeltaExclusions: GraderDeltaExclusion | undefined = eligibilityKnown
    ? {
        included: graderIncluded,
        excluded: graderExcluded,
        excludedByReason: [...excludedByReason.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([reason, count]) => ({ reason, count })),
      }
    : undefined;
  const targetReachedCount = succeeded.filter((r) => r.stoppedReason === "target_reached").length;

  const totalUsage: WorkflowTokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };
  for (const r of succeeded) {
    totalUsage.inputTokens += r.usage.inputTokens;
    totalUsage.outputTokens += r.usage.outputTokens;
    totalUsage.totalTokens += r.usage.totalTokens;
  }

  const totalDurationMs = caseResults.reduce((sum, r) => sum + r.durationMs, 0);

  const grouped = new Map<Category, BenchCaseOutcome[]>();
  for (const r of caseResults) {
    const bucket = grouped.get(r.category);
    if (bucket) {
      bucket.push(r);
    } else {
      grouped.set(r.category, [r]);
    }
  }

  const byCategory: Partial<Record<Category, CategorySummary>> = {};
  for (const cat of CATEGORIES) {
    const bucket = grouped.get(cat);
    if (!bucket || bucket.length === 0) continue;
    const catOk = bucket.filter((r): r is BenchCaseSuccess => r.status === "ok");
    const catMeanInitial =
      catOk.length > 0 ? catOk.reduce((sum, r) => sum + r.initialComposite, 0) / catOk.length : 0;
    const catMeanBest =
      catOk.length > 0 ? catOk.reduce((sum, r) => sum + r.bestComposite, 0) / catOk.length : 0;
    byCategory[cat] = {
      count: bucket.length,
      succeeded: catOk.length,
      failed: bucket.length - catOk.length,
      meanInitialComposite: catMeanInitial,
      meanBestComposite: catMeanBest,
      meanDelta: catMeanBest - catMeanInitial,
    };
  }

  return {
    meta,
    casesTotal: caseResults.length,
    casesSucceeded: succeeded.length,
    casesFailed: failed.length,
    meanInitialComposite,
    meanBestComposite,
    ...(meanLastComposite !== undefined ? { meanLastComposite } : {}),
    meanDelta,
    improvedCount,
    targetReachedCount,
    graderDeltas,
    ...(graderDeltaExclusions ? { graderDeltaExclusions } : {}),
    byCategory,
    totalUsage,
    totalDurationMs,
    cases: caseResults,
  };
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const normalized = line.startsWith("export ") ? line.slice("export ".length).trim() : line;
    const eqIdx = normalized.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = normalized.slice(0, eqIdx).trim();
    if (!key || process.env[key] !== undefined) continue;
    let value = normalized.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function loadLocalEnvFiles(): void {
  loadEnvFile(join(REPO_ROOT, ".env.local"));
  loadEnvFile(join(REPO_ROOT, ".env"));
}

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function sanitizeModelSpec(model: string): string {
  return model.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
}

function formatDelta(delta: number): string {
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(3)}`;
}

async function main(argv: string[]): Promise<void> {
  loadLocalEnvFiles();

  const args = parseBenchRunArgs(argv);
  if (args.help) {
    process.stdout.write(BENCH_RUN_USAGE);
    return;
  }

  const datasetDir = resolveDatasetDir(args.dataset);
  const { cases: allCases, problems } = loadCases(datasetDir);
  if (problems.length > 0) {
    console.error(`Warning: dataset had ${problems.length} case load problem(s).`);
  }

  const caseIds = args.smoke ? loadSmokeDevIds(datasetDir) : args.caseIds;

  const selectedCases = selectCases(allCases, {
    split: args.split,
    final: args.final,
    ...(args.category !== undefined ? { category: args.category } : {}),
    ...(args.source !== undefined ? { source: args.source } : {}),
    ...(caseIds !== undefined ? { caseIds } : {}),
    ...(args.limit !== undefined ? { limit: args.limit } : {}),
  });

  if (selectedCases.length === 0) {
    throw new Error("No benchmark cases matched the given filters.");
  }

  const startedAtDate = new Date();
  const outDir = args.out
    ? userPath(args.out)
    : join(
        REPO_ROOT,
        "evals",
        "results",
        `${formatTimestamp(startedAtDate)}-${sanitizeModelSpec(args.model)}`,
      );
  mkdirSync(outDir, { recursive: true });
  assertDoesNotExist(join(outDir, "summary.json"));

  const renderMode = args.local ? "local" : "docker";
  const provenance = collectRunProvenance(renderMode);
  requireDockerDigest(renderMode, provenance.dockerImageDigest);
  const registry = createProviderRegistry();
  const grader = await createGrader({ render: { mode: renderMode } });
  const caller = createCallerForBenchRun(args, registry);

  if (args.paired) {
    await runPairedBenchmark({
      args,
      selectedCases,
      datasetDir,
      outDir,
      renderMode,
      grader,
      caller,
      registry,
      startedAt: startedAtDate,
    });
    return;
  }

  let datasetVersion = datasetDir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown";
  const outcomes: BenchCaseOutcome[] = [];
  for (const selected of selectedCases) {
    for (let repeat = 1; repeat <= args.repeats; repeat++) {
      const caseOutDir =
        args.repeats === 1
          ? join(outDir, "cases", selected.id)
          : join(outDir, "cases", selected.id, repeatDirName(repeat));
      assertDoesNotExist(caseOutDir);
    }
  }

  console.log(
    `Running FixpointBench: model=${args.model} | cases=${selectedCases.length} | split=${args.split} | maxIterations=${args.maxIterations} | strategy=${args.strategy} | render=${renderMode}`,
  );
  if (renderMode === "local") {
    console.warn(UNOFFICIAL_WARNING);
  }
  if (args.strategy === "resample" && (args.temperature ?? 0) === 0) {
    console.warn("Warning: --strategy resample at temperature 0 yields near-identical samples.");
  }
  console.log(`Output: ${repoRelative(outDir)}`);

  for (let i = 0; i < selectedCases.length; i++) {
    const c = selectedCases[i] as BenchmarkCase;
    for (let repeat = 1; repeat <= args.repeats; repeat++) {
      const tCase = performance.now();
      const caseOutDir =
        args.repeats === 1
          ? join(outDir, "cases", c.id)
          : join(outDir, "cases", c.id, repeatDirName(repeat));

      try {
        const loaded = loadCase(datasetDir, c.id);
        datasetVersion = loaded.datasetVersion;

        const input: WorkflowInput = {
          caseId: loaded.case.id,
          datasetVersion: loaded.datasetVersion,
          viewport: loaded.case.input.viewport,
          colorScheme: loaded.colorScheme,
          ...(loaded.case.input.description ? { description: loaded.case.input.description } : {}),
          ...(loaded.referencePng ? { screenshot: loaded.referencePng } : {}),
          screenshotPath: repoRelative(join(caseOutDir, "best.png")),
        };

        const result = await runWorkflow(input, {
          grader,
          caller,
          maxIterations: args.maxIterations,
          strategy: args.strategy,
          targetScore: args.targetScore,
          supportsVision: args.supportsVision,
          ...(args.temperature !== undefined ? { temperature: args.temperature } : {}),
        });

        mkdirSync(caseOutDir, { recursive: true });
        writeFileSync(join(caseOutDir, "best.tsx"), result.best.tsx, "utf8");
        if (result.best.screenshot) {
          writeFileSync(join(caseOutDir, "best.png"), result.best.screenshot);
        }

        const traceSteps = result.steps.map((step) => {
          let screenshotFile: string | undefined;
          if (step.screenshot) {
            screenshotFile = `iter-${step.iteration}.png`;
            writeFileSync(join(caseOutDir, screenshotFile), step.screenshot);
          }
          writeFileSync(join(caseOutDir, `iter-${step.iteration}.tsx`), step.tsx, "utf8");
          writeFileSync(
            join(caseOutDir, `iter-${step.iteration}.report.json`),
            `${JSON.stringify(step.report, null, 2)}\n`,
            "utf8",
          );
          return {
            iteration: step.iteration,
            phase: step.phase,
            tsx: step.tsx,
            report: step.report,
            ...(step.usage ? { usage: step.usage } : {}),
            durationMs: step.durationMs,
            ...(screenshotFile ? { screenshotFile } : {}),
          };
        });

        const trace = {
          caseId: c.id,
          datasetVersion: loaded.datasetVersion,
          model: args.model,
          category: c.category,
          source: c.source,
          split: c.split,
          repeat,
          viewport: loaded.case.input.viewport,
          colorScheme: loaded.colorScheme,
          stoppedReason: result.stoppedReason,
          bestIteration: result.best.iteration,
          totalUsage: result.totalUsage,
          totalDurationMs: result.totalDurationMs,
          steps: traceSteps,
        };
        writeFileSync(
          join(caseOutDir, "trace.json"),
          `${JSON.stringify(trace, null, 2)}\n`,
          "utf8",
        );

        const initialStep = result.steps[0];
        const lastStep = result.steps[result.steps.length - 1];
        const initialComposite = initialStep?.report.composite ?? 0;
        const bestComposite = result.best.report.composite;
        const delta = bestComposite - initialComposite;

        const outcome: BenchCaseSuccess = {
          caseId: c.id,
          category: c.category,
          source: c.source,
          split: c.split,
          status: "ok",
          initialComposite,
          bestComposite,
          ...(lastStep ? { lastComposite: lastStep.report.composite } : {}),
          delta,
          bestIteration: result.best.iteration,
          iterations: result.steps.length,
          stoppedReason: result.stoppedReason,
          ...(initialStep?.report.gatedBy ? { initialGatedBy: initialStep.report.gatedBy } : {}),
          ...(result.best.report.gatedBy ? { bestGatedBy: result.best.report.gatedBy } : {}),
          ...(initialStep ? { initialGraders: graderScores(initialStep.report) } : {}),
          bestGraders: graderScores(result.best.report),
          ...(initialStep
            ? {
                initialCompiled: graderPass(initialStep.report, "compile"),
                initialRendered: graderPass(initialStep.report, "render"),
              }
            : {}),
          bestCompiled: graderPass(result.best.report, "compile"),
          bestRendered: graderPass(result.best.report, "render"),
          usage: result.totalUsage,
          durationMs: result.totalDurationMs,
          ...(args.repeats > 1 ? { repeat } : {}),
        };
        outcomes.push(outcome);

        console.log(
          `[${i + 1}/${selectedCases.length}${args.repeats > 1 ? ` r${repeat}` : ""}] ${c.id} (${c.category}) | iter1=${initialComposite.toFixed(3)} -> best=${bestComposite.toFixed(3)} (${formatDelta(delta)}) | iters=${result.steps.length} | ${(result.totalDurationMs / 1000).toFixed(1)}s`,
        );
      } catch (err) {
        if (err instanceof BudgetExceededError || err instanceof PaidReferenceDisabledError) {
          throw err;
        }
        const durationMs = Math.round(performance.now() - tCase);
        const message = err instanceof Error ? err.message : String(err);
        outcomes.push({
          caseId: c.id,
          category: c.category,
          source: c.source,
          split: c.split,
          status: "error",
          error: message,
          durationMs,
          ...(args.repeats > 1 ? { repeat } : {}),
        });
        console.error(
          `[${i + 1}/${selectedCases.length}${args.repeats > 1 ? ` r${repeat}` : ""}] ${c.id} (${c.category}) | ERROR: ${message} | ${(durationMs / 1000).toFixed(1)}s`,
        );
      }

      const lastSlot = i === selectedCases.length - 1 && repeat === args.repeats;
      if (args.delayMs > 0 && !lastSlot) {
        await delay(args.delayMs);
      }
    }
  }

  const finishedAtDate = new Date();
  const meta: BenchRunMeta = {
    model: args.model,
    datasetVersion,
    split: args.split,
    final: args.final,
    maxIterations: args.maxIterations,
    strategy: args.strategy,
    ...(args.temperature !== undefined ? { temperature: args.temperature } : {}),
    targetScore: args.targetScore,
    renderMode,
    official: renderMode === "docker",
    graderVersion: GRADER_VERSION,
    supportsVision: args.supportsVision,
    delayMs: args.delayMs,
    startedAt: startedAtDate.toISOString(),
    finishedAt: finishedAtDate.toISOString(),
    gitCommit: provenance.gitCommit,
    gitDirty: provenance.gitDirty,
    gitDirtyFiles: provenance.gitDirtyFiles,
    dockerImage: provenance.dockerImage,
    dockerImageDigest: provenance.dockerImageDigest,
    repeats: args.repeats,
    ...(registry.budgetTracker.spentUsd > 0
      ? { paidSpendUsd: registry.budgetTracker.spentUsd }
      : {}),
  };

  const summary = summarizeRun(meta, outcomes);
  writeFileSync(join(outDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log("");
  console.log("=== FixpointBench Summary ===");
  console.log(
    `Cases: ${summary.casesSucceeded}/${summary.casesTotal} succeeded (${summary.casesFailed} failed)`,
  );
  console.log(
    `1-shot (iter 1) mean composite: ${summary.meanInitialComposite.toFixed(4)} | Repair loop (best) mean composite: ${summary.meanBestComposite.toFixed(4)} (${formatDelta(summary.meanDelta)})`,
  );
  if (summary.meanLastComposite !== undefined) {
    console.log(
      `Last iteration mean composite: ${summary.meanLastComposite.toFixed(4)} (best - last selection effect: ${formatDelta(summary.meanBestComposite - summary.meanLastComposite)})`,
    );
  }
  const graderChanges = WEIGHTED_GRADERS.flatMap((id) => {
    const d = summary.graderDeltas[id];
    if (!d) return [];
    return [
      `${id} ${d.meanInitial.toFixed(3)}->${d.meanBest.toFixed(3)} (${formatDelta(d.meanDelta)})`,
    ];
  });
  console.log(`Per-grader change (iter 1 -> best): ${graderChanges.join(" | ")}`);
  if (summary.graderDeltaExclusions) {
    const reasons = summary.graderDeltaExclusions.excludedByReason
      .map((e) => `${e.reason}=${e.count}`)
      .join(", ");
    console.log(
      `Per-grader exclusions: included=${summary.graderDeltaExclusions.included} excluded=${summary.graderDeltaExclusions.excluded}${reasons ? ` (${reasons})` : ""}`,
    );
  }
  console.log(
    `Improved: ${summary.improvedCount}/${summary.casesSucceeded} | Target reached: ${summary.targetReachedCount}/${summary.casesSucceeded}`,
  );
  console.log(
    `Tokens: ${summary.totalUsage.totalTokens} (in=${summary.totalUsage.inputTokens}, out=${summary.totalUsage.outputTokens}) | Duration: ${(summary.totalDurationMs / 1000).toFixed(1)}s`,
  );
  if (meta.paidSpendUsd !== undefined) {
    console.log(`Paid reference spend: $${meta.paidSpendUsd.toFixed(6)}`);
  }
  if (!meta.official) {
    console.warn(UNOFFICIAL_WARNING);
  }
  console.log(`Saved summary to ${repoRelative(join(outDir, "summary.json"))}`);
}

const isMain =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
