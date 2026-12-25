/**
 * pnpm bench:compare --model <provider:modelId> [options]
 *
 * Apples-to-apples A/B experiment comparing Fixpoint's fixed
 * `generate -> render -> grade -> repair` workflow (`runWorkflow`) against
 * the autonomous tool-calling agent (`runAgent`) on the exact same LLM call budget.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { type BenchmarkCase, createGrader, GRADER_VERSION } from "@fixpoint/graders";
import {
  BudgetExceededError,
  createProviderRegistry,
  PaidReferenceDisabledError,
} from "@fixpoint/providers";
import {
  createProviderCaller,
  loadEnvFiles,
  runAgent,
  runWorkflow,
  type StoppedReason,
  type WorkflowInput,
  type WorkflowTokenUsage,
} from "@fixpoint/workflow";
import { CATEGORIES, type Category, loadCases, loadSmokeDevIds } from "./dataset.js";
import { loadCase, REPO_ROOT, repoRelative, resolveDatasetDir, userPath } from "./paths.js";
import { type BenchSource, type BenchSplit, selectCases, UNOFFICIAL_WARNING } from "./run.js";

const DEFAULT_SPLIT = "dev" as const;
const DEFAULT_BUDGET = 3;
const DEFAULT_TARGET_SCORE = 0.98;
const DEFAULT_DELAY_MS = 0;
const TIE_THRESHOLD = 0.005;
const VERDICT_THRESHOLD = 0.01;

export interface BenchCompareArgs {
  help: boolean;
  model: string;
  dataset?: string;
  split: BenchSplit;
  final: boolean;
  category?: Category;
  source?: BenchSource;
  caseIds?: string[];
  smoke: boolean;
  limit?: number;
  budget: number;
  targetScore: number;
  delayMs: number;
  local: boolean;
  supportsVision: boolean;
  agentScreenshot: boolean;
  out?: string;
}

export interface CompareMeta {
  model: string;
  datasetVersion: string;
  split: BenchSplit;
  final: boolean;
  budget: number;
  targetScore: number;
  renderMode: "docker" | "local";
  /** Only Docker renders (pinned fonts, sandbox) count as benchmark results; `--local` runs are dev-only. */
  official: boolean;
  graderVersion: string;
  supportsVision: boolean;
  /** Whether `evaluate_candidate` returned the candidate screenshot to the agent (the fixed loop always gets it). */
  agentScreenshot: boolean;
  delayMs: number;
  startedAt: string;
  finishedAt: string;
  paidSpendUsd?: number;
}

export type CompareFixedOutcome =
  | {
      status: "ok";
      composite: number;
      initialComposite: number;
      iterations: number;
      gatedBy?: string;
      stoppedReason: StoppedReason;
      usage: WorkflowTokenUsage;
      durationMs: number;
    }
  | {
      status: "error";
      error: string;
      durationMs: number;
    };

export type CompareAgentOutcome =
  | {
      status: "ok";
      composite: number;
      evaluations: number;
      llmCalls: number;
      toolCalls: number;
      gatedBy?: string;
      stoppedReason: StoppedReason;
      usage: WorkflowTokenUsage;
      durationMs: number;
    }
  | {
      status: "error";
      error: string;
      durationMs: number;
    };

export type CaseWinner = "agent" | "fixed" | "tie";

export interface CompareCaseRow {
  caseId: string;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  fixed: CompareFixedOutcome;
  agent: CompareAgentOutcome;
  diff?: number;
  winner?: CaseWinner;
}

export type CompareVerdict = "agent_wins" | "fixed_wins" | "tie";

export interface CompareSummary {
  meta: CompareMeta;
  casesTotal: number;
  casesCompared: number;
  fixedMeanComposite: number;
  agentMeanComposite: number;
  agentMinusFixed: number;
  agentWins: number;
  fixedWins: number;
  ties: number;
  fixedTotalTokens: number;
  agentTotalTokens: number;
  /** Graded candidates across compared cases. Equal LLM calls do not imply equal evaluations. */
  fixedTotalEvaluations: number;
  agentTotalEvaluations: number;
  fixedTotalDurationMs: number;
  agentTotalDurationMs: number;
  verdict: CompareVerdict;
  cases: readonly CompareCaseRow[];
}

export const BENCH_COMPARE_USAGE = `Usage: pnpm bench:compare --model <provider:modelId> [options]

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
  --budget <N>                 Shared LLM call budget >= 1 for both fixed & agent (default: 3)
  --target-score <0..1>        Early-stop target composite score (default: 0.98)
  --delay-ms <N>               Pause in milliseconds between runs >= 0 (default: 0)
  --local                      Use local host Chromium render mode instead of Docker (dev only: results are marked unofficial)
  --no-vision                  Disable image inputs for text-only models
  --no-agent-screenshot        Do not return candidate screenshots from evaluate_candidate (reproduces the pre-fix agent)
  --out <dir>                  Output directory (default: evals/results/compare-<timestamp>-<model>)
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

export function parseBenchCompareArgs(argv: string[]): BenchCompareArgs {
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
      budget: { type: "string", default: String(DEFAULT_BUDGET) },
      "target-score": { type: "string", default: String(DEFAULT_TARGET_SCORE) },
      "delay-ms": { type: "string", default: String(DEFAULT_DELAY_MS) },
      local: { type: "boolean", default: false },
      "no-vision": { type: "boolean", default: false },
      "no-agent-screenshot": { type: "boolean", default: false },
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
      budget: DEFAULT_BUDGET,
      targetScore: DEFAULT_TARGET_SCORE,
      delayMs: DEFAULT_DELAY_MS,
      local: false,
      supportsVision: true,
      agentScreenshot: true,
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
  const budget = parsePositiveInt("--budget", values.budget);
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
    budget,
    targetScore,
    delayMs,
    local: values.local,
    supportsVision: !values["no-vision"],
    agentScreenshot: !values["no-agent-screenshot"],
    ...(out ? { out } : {}),
  };
}

function classifyCaseDiff(diff: number): CaseWinner {
  if (Math.abs(diff) < TIE_THRESHOLD) return "tie";
  return diff > 0 ? "agent" : "fixed";
}

export function summarizeComparison(
  meta: CompareMeta,
  rows: readonly CompareCaseRow[],
): CompareSummary {
  let fixedScoreSum = 0;
  let agentScoreSum = 0;
  let casesCompared = 0;
  let agentWins = 0;
  let fixedWins = 0;
  let ties = 0;
  let fixedTotalTokens = 0;
  let agentTotalTokens = 0;
  let fixedTotalEvaluations = 0;
  let agentTotalEvaluations = 0;
  let fixedTotalDurationMs = 0;
  let agentTotalDurationMs = 0;

  for (const row of rows) {
    fixedTotalDurationMs += row.fixed.durationMs;
    agentTotalDurationMs += row.agent.durationMs;

    if (row.fixed.status === "ok") {
      fixedTotalTokens += row.fixed.usage.totalTokens;
    }
    if (row.agent.status === "ok") {
      agentTotalTokens += row.agent.usage.totalTokens;
    }

    if (row.fixed.status === "ok" && row.agent.status === "ok") {
      casesCompared += 1;
      fixedScoreSum += row.fixed.composite;
      agentScoreSum += row.agent.composite;
      fixedTotalEvaluations += row.fixed.iterations;
      agentTotalEvaluations += row.agent.evaluations;
      const diff = row.agent.composite - row.fixed.composite;
      const winner = classifyCaseDiff(diff);
      if (winner === "agent") agentWins += 1;
      else if (winner === "fixed") fixedWins += 1;
      else ties += 1;
    }
  }

  const fixedMeanComposite = casesCompared > 0 ? fixedScoreSum / casesCompared : 0;
  const agentMeanComposite = casesCompared > 0 ? agentScoreSum / casesCompared : 0;
  const agentMinusFixed = agentMeanComposite - fixedMeanComposite;

  let verdict: CompareVerdict = "tie";
  if (agentMinusFixed >= VERDICT_THRESHOLD) {
    verdict = "agent_wins";
  } else if (agentMinusFixed <= -VERDICT_THRESHOLD) {
    verdict = "fixed_wins";
  }

  return {
    meta,
    casesTotal: rows.length,
    casesCompared,
    fixedMeanComposite,
    agentMeanComposite,
    agentMinusFixed,
    agentWins,
    fixedWins,
    ties,
    fixedTotalTokens,
    agentTotalTokens,
    fixedTotalEvaluations,
    agentTotalEvaluations,
    fixedTotalDurationMs,
    agentTotalDurationMs,
    verdict,
    cases: rows,
  };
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

function formatSigned(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(3)}`;
}

function formatTokens(tokens: number): string {
  if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}k tok`;
  }
  return `${tokens} tok`;
}

async function main(argv: string[]): Promise<void> {
  loadEnvFiles({ cwd: REPO_ROOT });

  const args = parseBenchCompareArgs(argv);
  if (args.help) {
    process.stdout.write(BENCH_COMPARE_USAGE);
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
        `compare-${formatTimestamp(startedAtDate)}-${sanitizeModelSpec(args.model)}`,
      );
  mkdirSync(outDir, { recursive: true });

  const renderMode = args.local ? "local" : "docker";
  const registry = createProviderRegistry();
  const grader = await createGrader({ render: { mode: renderMode } });
  const fixedCaller = createProviderCaller({
    specs: [args.model],
    mode: "benchmark",
    registry,
  });

  let datasetVersion = datasetDir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown";
  const rows: CompareCaseRow[] = [];

  console.log(
    `Running A/B comparison (fixed vs agent): model=${args.model} | cases=${selectedCases.length} | split=${args.split} | budget=${args.budget} | render=${renderMode}`,
  );
  console.log(`Output: ${repoRelative(outDir)}`);
  if (renderMode === "local") {
    console.warn(UNOFFICIAL_WARNING);
  }

  for (let i = 0; i < selectedCases.length; i++) {
    const c = selectedCases[i] as BenchmarkCase;
    const loaded = loadCase(datasetDir, c.id);
    datasetVersion = loaded.datasetVersion;

    const baseInput: WorkflowInput = {
      caseId: loaded.case.id,
      datasetVersion: loaded.datasetVersion,
      viewport: loaded.case.input.viewport,
      colorScheme: loaded.colorScheme,
      ...(loaded.case.input.description ? { description: loaded.case.input.description } : {}),
      ...(loaded.referencePng ? { screenshot: loaded.referencePng } : {}),
    };

    // 1. Run fixed workflow
    let fixedOutcome: CompareFixedOutcome;
    const tFixed = performance.now();
    try {
      const fixedResult = await runWorkflow(baseInput, {
        grader,
        caller: fixedCaller,
        maxIterations: args.budget,
        targetScore: args.targetScore,
        supportsVision: args.supportsVision,
      });
      fixedOutcome = {
        status: "ok",
        composite: fixedResult.best.report.composite,
        initialComposite: fixedResult.steps[0]?.report.composite ?? 0,
        iterations: fixedResult.steps.length,
        ...(fixedResult.best.report.gatedBy ? { gatedBy: fixedResult.best.report.gatedBy } : {}),
        stoppedReason: fixedResult.stoppedReason,
        usage: fixedResult.totalUsage,
        durationMs: fixedResult.totalDurationMs,
      };
    } catch (err) {
      if (err instanceof BudgetExceededError || err instanceof PaidReferenceDisabledError) {
        throw err;
      }
      fixedOutcome = {
        status: "error",
        error: err instanceof Error ? err.message : String(err),
        durationMs: Math.round(performance.now() - tFixed),
      };
    }

    if (args.delayMs > 0) {
      await delay(args.delayMs);
    }

    // 2. Run autonomous agent on the exact same call budget
    let agentOutcome: CompareAgentOutcome;
    const tAgent = performance.now();
    try {
      const resolved = registry.resolve(args.model);
      const agentResult = await runAgent(baseInput, {
        grader,
        model: resolved.model,
        maxCalls: args.budget,
        targetScore: args.targetScore,
        supportsVision: args.supportsVision,
        sendCandidateScreenshot: args.agentScreenshot,
        onUsage: (usage) => {
          if (resolved.isPaid) {
            registry.budgetTracker.record(resolved.spec.raw, usage, resolved.pricing);
          }
        },
      });
      agentOutcome = {
        status: "ok",
        composite: agentResult.best.report.composite,
        evaluations: agentResult.steps.length,
        llmCalls: agentResult.llmCalls,
        toolCalls: agentResult.toolCalls.length,
        ...(agentResult.best.report.gatedBy ? { gatedBy: agentResult.best.report.gatedBy } : {}),
        stoppedReason: agentResult.stoppedReason,
        usage: agentResult.totalUsage,
        durationMs: agentResult.totalDurationMs,
      };
    } catch (err) {
      if (err instanceof BudgetExceededError || err instanceof PaidReferenceDisabledError) {
        throw err;
      }
      agentOutcome = {
        status: "error",
        error: err instanceof Error ? err.message : String(err),
        durationMs: Math.round(performance.now() - tAgent),
      };
    }

    let diff: number | undefined;
    let winner: CaseWinner | undefined;
    if (fixedOutcome.status === "ok" && agentOutcome.status === "ok") {
      diff = agentOutcome.composite - fixedOutcome.composite;
      winner = classifyCaseDiff(diff);
    }

    const row: CompareCaseRow = {
      caseId: c.id,
      category: c.category,
      source: c.source,
      split: c.split,
      fixed: fixedOutcome,
      agent: agentOutcome,
      ...(diff !== undefined ? { diff } : {}),
      ...(winner !== undefined ? { winner } : {}),
    };
    rows.push(row);

    const fixedStr =
      fixedOutcome.status === "ok"
        ? `${fixedOutcome.composite.toFixed(3)} (${formatTokens(fixedOutcome.usage.totalTokens)})`
        : `ERR(${fixedOutcome.error})`;
    const agentStr =
      agentOutcome.status === "ok"
        ? `${agentOutcome.composite.toFixed(3)} (${formatTokens(agentOutcome.usage.totalTokens)})`
        : `ERR(${agentOutcome.error})`;
    const diffStr =
      diff !== undefined && winner !== undefined ? `${formatSigned(diff)} [${winner}]` : "n/a";

    console.log(
      `[${i + 1}/${selectedCases.length}] ${c.id} | fixed=${fixedStr} vs agent=${agentStr} | diff=${diffStr}`,
    );

    if (args.delayMs > 0 && i < selectedCases.length - 1) {
      await delay(args.delayMs);
    }
  }

  const finishedAtDate = new Date();
  const meta: CompareMeta = {
    model: args.model,
    datasetVersion,
    split: args.split,
    final: args.final,
    budget: args.budget,
    targetScore: args.targetScore,
    renderMode,
    official: renderMode === "docker",
    graderVersion: GRADER_VERSION,
    supportsVision: args.supportsVision,
    agentScreenshot: args.agentScreenshot,
    delayMs: args.delayMs,
    startedAt: startedAtDate.toISOString(),
    finishedAt: finishedAtDate.toISOString(),
    ...(registry.budgetTracker.spentUsd > 0
      ? { paidSpendUsd: registry.budgetTracker.spentUsd }
      : {}),
  };

  const summary = summarizeComparison(meta, rows);
  const outFile = join(outDir, "comparison.json");
  writeFileSync(outFile, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  console.log("");
  console.log("=== Fixed Workflow vs. Autonomous Agent ===");
  console.log(`Model:          ${meta.model} (budget=${meta.budget} LLM calls)`);
  console.log(`Cases compared: ${summary.casesCompared}/${summary.casesTotal}`);
  console.log(
    `Mean composite: fixed=${summary.fixedMeanComposite.toFixed(4)} | agent=${summary.agentMeanComposite.toFixed(4)} | diff=${formatSigned(summary.agentMinusFixed)}`,
  );
  console.log(
    `Record (W/T/L): agent=${summary.agentWins} | ties=${summary.ties} | fixed=${summary.fixedWins}`,
  );
  console.log(
    `Total tokens:   fixed=${formatTokens(summary.fixedTotalTokens)} | agent=${formatTokens(summary.agentTotalTokens)}`,
  );
  console.log(
    `Evaluations:    fixed=${summary.fixedTotalEvaluations} | agent=${summary.agentTotalEvaluations} (graded candidates; agent screenshot=${meta.agentScreenshot ? "on" : "off"})`,
  );
  console.log(
    `Total duration: fixed=${(summary.fixedTotalDurationMs / 1000).toFixed(1)}s | agent=${(summary.agentTotalDurationMs / 1000).toFixed(1)}s`,
  );
  console.log(`Verdict:        ${summary.verdict.toUpperCase()}`);
  if (meta.paidSpendUsd !== undefined) {
    console.log(`Paid spend:     $${meta.paidSpendUsd.toFixed(6)}`);
  }
  if (!meta.official) {
    console.warn(UNOFFICIAL_WARNING);
  }
  console.log(`Saved comparison to ${repoRelative(outFile)}`);
}

const isMain =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
