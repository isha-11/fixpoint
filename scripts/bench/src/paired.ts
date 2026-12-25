/**
 * Paired repair vs resample evaluation.
 * One first draft is generated and graded, then reused as iteration 1 in both arms.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { BenchmarkCase, GradeInput, GradeReport, Grader } from "@fixpoint/graders";
import { GRADER_VERSION } from "@fixpoint/graders";
import {
  BudgetExceededError,
  PaidReferenceDisabledError,
  type ProviderRegistry,
} from "@fixpoint/providers";
import type { WorkflowOptions } from "@fixpoint/workflow";
import {
  type ModelCaller,
  runWorkflow,
  type WorkflowInput,
  type WorkflowStep,
  type WorkflowTokenUsage,
} from "@fixpoint/workflow";
import type { BenchRunArgs, BenchSource, BenchSplit } from "./bench-types.js";
import type { Category } from "./dataset.js";
import {
  type BootstrapCase,
  type BootstrapInterval,
  DEFAULT_BOOTSTRAP_SAMPLES,
  DEFAULT_BOOTSTRAP_SEED,
  emptyPassSnapshot,
  type GraderChangeReport,
  type PassRates,
  type PassSnapshot,
  pairedCaseBootstrap,
  passSnapshot,
  summarizeGraderChanges,
  summarizePassRates,
} from "./metrics.js";
import { loadCase, repoRelative } from "./paths.js";
import { collectRunProvenance, type RunProvenance } from "./provenance.js";

const UNOFFICIAL_WARNING =
  "Warning: --local renders use host fonts and no sandbox; results are marked official=false and are not benchmark results.";

export const DEFAULT_PAIRED_TEMPERATURE = 0.8;
export const PAIRED_ARMS = ["repair", "resample"] as const;
export type PairedArm = (typeof PAIRED_ARMS)[number];

export type PairedGradeFn = (
  grader: Grader,
  input: GradeInput,
) => Promise<{ report: GradeReport; screenshot?: Buffer }>;

export interface PairedEvalOptions {
  grader: Grader;
  /** Shared caller. Both arms receive this same function, hence the same temperature. */
  caller: ModelCaller;
  temperature: number;
  maxIterations: number;
  targetScore: number;
  supportsVision: boolean;
  gradeFn?: PairedGradeFn;
}

export interface ArmCandidateRecord {
  iteration: number;
  phase: WorkflowStep["phase"];
  tsx: string;
  report: WorkflowStep["report"];
  usage?: WorkflowTokenUsage;
  durationMs: number;
  pass: PassSnapshot;
}

export interface ArmResult {
  arm: PairedArm;
  temperature: number;
  iterationsUsed: number;
  stoppedReason: string;
  bestIteration: number;
  usage: WorkflowTokenUsage;
  initial: PassSnapshot;
  best: PassSnapshot;
  last: PassSnapshot;
  initialComposite: number;
  bestComposite: number;
  lastComposite: number;
  steps: ArmCandidateRecord[];
}

export interface PairedCaseRepeatResult {
  caseId: string;
  repeat: number;
  category: Category;
  source: BenchSource;
  split: "dev" | "heldout";
  app?: string;
  status: "ok" | "error";
  error?: string;
  sharedDraft?: ArmCandidateRecord;
  repair?: ArmResult;
  resample?: ArmResult;
  durationMs: number;
}

export interface SourcePassBlock {
  iteration1: PassRates;
  best: PassRates;
  last: PassRates;
}

export interface ArmPassSummary {
  overall: SourcePassBlock;
  synthetic: SourcePassBlock;
  real: SourcePassBlock;
  realByApp: Record<string, SourcePassBlock & { caseIds: string[] }>;
}

export interface CompositeSecondary {
  meanInitial: number;
  meanBest: number;
  meanLast: number;
}

export interface PairedSummary {
  meta: PairedRunMeta;
  casesTotal: number;
  repeats: number;
  observations: number;
  passRates: Record<PairedArm, ArmPassSummary>;
  composite: Record<
    PairedArm,
    { synthetic: CompositeSecondary; real: CompositeSecondary; overall: CompositeSecondary }
  >;
  graderChanges: Record<PairedArm, GraderChangeReport>;
  primaryDelta: {
    best: BootstrapInterval;
    iteration1: BootstrapInterval;
    last: BootstrapInterval;
  };
  tokenUsage: {
    sharedFirstDraft: WorkflowTokenUsage;
    repairArm: WorkflowTokenUsage;
    resampleArm: WorkflowTokenUsage;
    runTotal: WorkflowTokenUsage;
  };
  totalDurationMs: number;
  cases: readonly PairedCaseRepeatResult[];
}

export interface PairedRunMeta extends RunProvenance {
  model: string;
  datasetVersion: string;
  split: BenchSplit;
  final: boolean;
  paired: true;
  repeats: number;
  maxIterations: number;
  temperature: number;
  repairTemperature: number;
  resampleTemperature: number;
  targetScore: number;
  renderMode: "docker" | "local";
  official: boolean;
  graderVersion: string;
  supportsVision: boolean;
  delayMs: number;
  bootstrapSeed: number;
  bootstrapSamples: number;
  startedAt: string;
  finishedAt: string;
  paidSpendUsd?: number;
}

function emptyUsage(): WorkflowTokenUsage {
  return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
}

function addUsage(total: WorkflowTokenUsage, usage: WorkflowTokenUsage | undefined): void {
  if (!usage) return;
  total.inputTokens += usage.inputTokens;
  total.outputTokens += usage.outputTokens;
  total.totalTokens += usage.totalTokens;
}

function subtractUsage(a: WorkflowTokenUsage, b: WorkflowTokenUsage): WorkflowTokenUsage {
  return {
    inputTokens: a.inputTokens - b.inputTokens,
    outputTokens: a.outputTokens - b.outputTokens,
    totalTokens: a.totalTokens - b.totalTokens,
  };
}

export function appFromTags(tags: readonly string[]): string | undefined {
  const tag = tags.find((t) => t.startsWith("app:"));
  return tag ? tag.slice("app:".length) : undefined;
}

export function repeatDirName(repeat: number): string {
  return `repeat-${String(repeat).padStart(2, "0")}`;
}

export function assertDoesNotExist(path: string): void {
  if (existsSync(path)) {
    throw new Error(`Refusing to overwrite existing path ${repoRelative(path)}.`);
  }
}

function writeNewFile(path: string, data: string | Buffer): void {
  assertDoesNotExist(path);
  writeFileSync(path, data);
}

function candidateRecord(step: WorkflowStep): ArmCandidateRecord {
  return {
    iteration: step.iteration,
    phase: step.phase,
    tsx: step.tsx,
    report: step.report,
    ...(step.usage ? { usage: step.usage } : {}),
    durationMs: step.durationMs,
    pass: passSnapshot(step.report),
  };
}

function armFromWorkflow(
  arm: PairedArm,
  temperature: number,
  result: Awaited<ReturnType<typeof runWorkflow>>,
): ArmResult {
  const last = result.steps[result.steps.length - 1];
  const initial = result.steps[0];
  return {
    arm,
    temperature,
    iterationsUsed: result.steps.length,
    stoppedReason: result.stoppedReason,
    bestIteration: result.best.iteration,
    usage: result.totalUsage,
    initial: passSnapshot(initial?.report),
    best: passSnapshot(result.best.report),
    last: passSnapshot(last?.report),
    initialComposite: initial?.report.composite ?? 0,
    bestComposite: result.best.report.composite,
    lastComposite: last?.report.composite ?? 0,
    steps: result.steps.map(candidateRecord),
  };
}

function workflowOpts(
  opts: PairedEvalOptions,
  extra: {
    maxIterations?: number;
    strategy?: WorkflowOptions["strategy"];
    seedStep?: WorkflowOptions["seedStep"];
  },
): WorkflowOptions {
  return {
    grader: opts.grader,
    caller: opts.caller,
    maxIterations: extra.maxIterations ?? opts.maxIterations,
    targetScore: opts.targetScore,
    supportsVision: opts.supportsVision,
    temperature: opts.temperature,
    ...(extra.strategy ? { strategy: extra.strategy } : {}),
    ...(extra.seedStep ? { seedStep: extra.seedStep } : {}),
    ...(opts.gradeFn ? { gradeFn: opts.gradeFn } : {}),
  };
}

export async function evaluatePairedCase(
  input: WorkflowInput,
  opts: PairedEvalOptions,
): Promise<{ shared: WorkflowStep; repair: ArmResult; resample: ArmResult }> {
  const first = await runWorkflow(
    input,
    workflowOpts(opts, { maxIterations: 1, strategy: "repair" }),
  );
  const shared = first.best;
  const repair = await runWorkflow(
    input,
    workflowOpts(opts, { strategy: "repair", seedStep: shared }),
  );
  const resample = await runWorkflow(
    input,
    workflowOpts(opts, { strategy: "resample", seedStep: shared }),
  );
  return {
    shared,
    repair: armFromWorkflow("repair", opts.temperature, repair),
    resample: armFromWorkflow("resample", opts.temperature, resample),
  };
}

function saveArmArtifacts(dir: string, arm: ArmResult): void {
  mkdirSync(dir, { recursive: true });
  writeNewFile(
    join(dir, "best.tsx"),
    arm.steps.find((s) => s.iteration === arm.bestIteration)?.tsx ?? "",
  );
  for (const step of arm.steps) {
    writeNewFile(join(dir, `iter-${step.iteration}.tsx`), step.tsx);
    writeNewFile(
      join(dir, `iter-${step.iteration}.report.json`),
      `${JSON.stringify(step.report, null, 2)}\n`,
    );
  }
  writeNewFile(join(dir, "trace.json"), `${JSON.stringify(arm, null, 2)}\n`);
}

function snapshotsFor(
  rows: readonly PairedCaseRepeatResult[],
  arm: PairedArm,
  which: "initial" | "best" | "last",
): PassSnapshot[] {
  return rows.map((row) => {
    if (row.status !== "ok") return emptyPassSnapshot();
    return row[arm]?.[which] ?? emptyPassSnapshot();
  });
}

function sourceBlock(rows: readonly PairedCaseRepeatResult[], arm: PairedArm): SourcePassBlock {
  return {
    iteration1: summarizePassRates(snapshotsFor(rows, arm, "initial")),
    best: summarizePassRates(snapshotsFor(rows, arm, "best")),
    last: summarizePassRates(snapshotsFor(rows, arm, "last")),
  };
}

function meanComposite(
  rows: readonly PairedCaseRepeatResult[],
  arm: PairedArm,
): CompositeSecondary {
  const ok = rows.filter((r) => r.status === "ok" && r[arm]);
  if (ok.length === 0) return { meanInitial: 0, meanBest: 0, meanLast: 0 };
  return {
    meanInitial: ok.reduce((s, r) => s + (r[arm]?.initialComposite ?? 0), 0) / ok.length,
    meanBest: ok.reduce((s, r) => s + (r[arm]?.bestComposite ?? 0), 0) / ok.length,
    meanLast: ok.reduce((s, r) => s + (r[arm]?.lastComposite ?? 0), 0) / ok.length,
  };
}

function bootstrapCases(
  rows: readonly PairedCaseRepeatResult[],
  which: "initial" | "best" | "last",
): BootstrapCase[] {
  const byCase = new Map<string, BootstrapCase>();
  for (const row of rows) {
    const current = byCase.get(row.caseId) ?? { caseId: row.caseId, repeats: [] };
    const repeats = [
      ...current.repeats,
      {
        repairPrimary: row.status === "ok" ? (row.repair?.[which].primary ?? false) : false,
        resamplePrimary: row.status === "ok" ? (row.resample?.[which].primary ?? false) : false,
      },
    ];
    byCase.set(row.caseId, { caseId: row.caseId, repeats });
  }
  return [...byCase.values()].sort((a, b) => a.caseId.localeCompare(b.caseId));
}

function graderRows(rows: readonly PairedCaseRepeatResult[], arm: PairedArm) {
  return rows.map((row) => {
    const result = row[arm];
    const initialStep = result?.steps[0];
    const bestStep = result?.steps.find((s) => s.iteration === result.bestIteration);
    return {
      initial: initialStep ? { report: initialStep.report } : {},
      best: bestStep ? { report: bestStep.report } : {},
    };
  });
}

export function summarizePairedRun(
  meta: PairedRunMeta,
  rows: readonly PairedCaseRepeatResult[],
): PairedSummary {
  const synthetic = rows.filter((r) => r.source === "synthetic");
  const real = rows.filter((r) => r.source === "real");
  const apps = [...new Set(real.map((r) => r.app ?? "unknown"))].sort();

  const passRates = {} as Record<PairedArm, ArmPassSummary>;
  const composite = {} as PairedSummary["composite"];
  const graderChanges = {} as Record<PairedArm, GraderChangeReport>;

  for (const arm of PAIRED_ARMS) {
    const realByApp: ArmPassSummary["realByApp"] = {};
    for (const app of apps) {
      const appRows = real.filter((r) => (r.app ?? "unknown") === app);
      realByApp[app] = {
        ...sourceBlock(appRows, arm),
        caseIds: [...new Set(appRows.map((r) => r.caseId))].sort(),
      };
    }
    passRates[arm] = {
      overall: sourceBlock(rows, arm),
      synthetic: sourceBlock(synthetic, arm),
      real: sourceBlock(real, arm),
      realByApp,
    };
    composite[arm] = {
      overall: meanComposite(rows, arm),
      synthetic: meanComposite(synthetic, arm),
      real: meanComposite(real, arm),
    };
    graderChanges[arm] = summarizeGraderChanges(graderRows(rows, arm));
  }

  const sharedFirstDraft = emptyUsage();
  const repairArm = emptyUsage();
  const resampleArm = emptyUsage();
  for (const row of rows) {
    addUsage(sharedFirstDraft, row.sharedDraft?.usage);
    addUsage(repairArm, row.repair?.usage);
    addUsage(resampleArm, row.resample?.usage);
  }
  const runTotal = emptyUsage();
  addUsage(runTotal, repairArm);
  addUsage(runTotal, subtractUsage(resampleArm, sharedFirstDraft));

  return {
    meta,
    casesTotal: new Set(rows.map((r) => r.caseId)).size,
    repeats: meta.repeats,
    observations: rows.length,
    passRates,
    composite,
    graderChanges,
    primaryDelta: {
      best: pairedCaseBootstrap(bootstrapCases(rows, "best"), {
        seed: meta.bootstrapSeed,
        samples: meta.bootstrapSamples,
      }),
      iteration1: pairedCaseBootstrap(bootstrapCases(rows, "initial"), {
        seed: meta.bootstrapSeed,
        samples: meta.bootstrapSamples,
      }),
      last: pairedCaseBootstrap(bootstrapCases(rows, "last"), {
        seed: meta.bootstrapSeed,
        samples: meta.bootstrapSamples,
      }),
    },
    tokenUsage: { sharedFirstDraft, repairArm, resampleArm, runTotal },
    totalDurationMs: rows.reduce((s, r) => s + r.durationMs, 0),
    cases: rows,
  };
}

function formatRate(rate: { count: number; n: number; pct: number }): string {
  return `${rate.count}/${rate.n} (${(rate.pct * 100).toFixed(1)}%)`;
}

function printPassBlock(label: string, block: SourcePassBlock): void {
  console.log(
    `  ${label} iter1 primary ${formatRate(block.iteration1.primary)} | best ${formatRate(block.best.primary)} | last ${formatRate(block.last.primary)}`,
  );
  console.log(
    `    compiles best ${formatRate(block.best.compiles)} | renders best ${formatRate(block.best.renders)} | a11y-clean best ${formatRate(block.best.a11yClean)}`,
  );
}

export function printPairedSummary(summary: PairedSummary): void {
  console.log("");
  console.log("=== Paired repair vs resample ===");
  console.log(
    `Temperature: ${summary.meta.temperature} (repair=${summary.meta.repairTemperature}, resample=${summary.meta.resampleTemperature}) | repeats=${summary.meta.repeats}`,
  );
  for (const arm of PAIRED_ARMS) {
    console.log(`${arm}:`);
    printPassBlock("overall", summary.passRates[arm].overall);
    printPassBlock("synthetic", summary.passRates[arm].synthetic);
    printPassBlock("real", summary.passRates[arm].real);
    for (const [app, block] of Object.entries(summary.passRates[arm].realByApp)) {
      printPassBlock(`real/${app} [${block.caseIds.join(", ")}]`, block);
    }
    const c = summary.composite[arm];
    console.log(
      `  composite (secondary) overall best ${c.overall.meanBest.toFixed(4)} | synthetic ${c.synthetic.meanBest.toFixed(4)} | real ${c.real.meanBest.toFixed(4)}`,
    );
    const g = summary.graderChanges[arm];
    console.log(
      `  per-grader changes: included=${g.included} excluded=${g.excluded}${
        g.excludedByReason.length > 0
          ? ` (${g.excludedByReason.map((e) => `${e.reason}=${e.count}`).join(", ")})`
          : ""
      }`,
    );
  }
  const d = summary.primaryDelta.best;
  console.log(
    `Repair - resample primary (best): ${d.estimate.toFixed(4)} | 95% CI [${d.ciLow.toFixed(4)}, ${d.ciHigh.toFixed(4)}] | seed=${d.seed} samples=${d.samples}`,
  );
  console.log(
    `Tokens: shared=${summary.tokenUsage.sharedFirstDraft.totalTokens} repairArm=${summary.tokenUsage.repairArm.totalTokens} resampleArm=${summary.tokenUsage.resampleArm.totalTokens} runTotal=${summary.tokenUsage.runTotal.totalTokens}`,
  );
}

export interface RunPairedBenchmarkParams {
  args: BenchRunArgs;
  selectedCases: readonly BenchmarkCase[];
  datasetDir: string;
  outDir: string;
  renderMode: "docker" | "local";
  grader: Grader;
  caller: ModelCaller;
  registry: ProviderRegistry;
  startedAt: Date;
  gradeFn?: PairedGradeFn;
}

export async function runPairedBenchmark(params: RunPairedBenchmarkParams): Promise<PairedSummary> {
  const { args, selectedCases, datasetDir, outDir, renderMode, grader, caller, registry } = params;
  const temperature = args.temperature ?? DEFAULT_PAIRED_TEMPERATURE;
  const repeats = args.repeats;
  const provenance = collectRunProvenance(renderMode);
  const rows: PairedCaseRepeatResult[] = [];
  let datasetVersion = datasetDir.split(/[\\/]/).filter(Boolean).pop() ?? "unknown";

  console.log(
    `Running paired FixpointBench: model=${args.model} | cases=${selectedCases.length} | repeats=${repeats} | temperature=${temperature} | maxIterations=${args.maxIterations} | render=${renderMode}`,
  );
  if (renderMode === "local") {
    console.warn(UNOFFICIAL_WARNING);
  }
  if (temperature === 0) {
    console.warn("Warning: paired resample at temperature 0 yields near-identical samples.");
  }
  console.log(`Output: ${repoRelative(outDir)}`);

  for (let i = 0; i < selectedCases.length; i++) {
    const c = selectedCases[i] as BenchmarkCase;
    for (let repeat = 1; repeat <= repeats; repeat++) {
      const tCase = performance.now();
      const caseOutDir = join(outDir, "cases", c.id, repeatDirName(repeat));
      try {
        assertDoesNotExist(caseOutDir);
        const loaded = loadCase(datasetDir, c.id);
        datasetVersion = loaded.datasetVersion;
        const input: WorkflowInput = {
          caseId: loaded.case.id,
          datasetVersion: loaded.datasetVersion,
          viewport: loaded.case.input.viewport,
          colorScheme: loaded.colorScheme,
          ...(loaded.case.input.description ? { description: loaded.case.input.description } : {}),
          ...(loaded.referencePng ? { screenshot: loaded.referencePng } : {}),
          screenshotPath: repoRelative(join(caseOutDir, "shared", "iter-1.png")),
        };

        const evaluated = await evaluatePairedCase(input, {
          grader,
          caller,
          temperature,
          maxIterations: args.maxIterations,
          targetScore: args.targetScore,
          supportsVision: args.supportsVision,
          ...(params.gradeFn ? { gradeFn: params.gradeFn } : {}),
        });

        mkdirSync(caseOutDir, { recursive: true });
        const sharedRecord = candidateRecord(evaluated.shared);
        mkdirSync(join(caseOutDir, "shared"), { recursive: true });
        writeNewFile(join(caseOutDir, "shared", "iter-1.tsx"), evaluated.shared.tsx);
        writeNewFile(
          join(caseOutDir, "shared", "iter-1.report.json"),
          `${JSON.stringify(evaluated.shared.report, null, 2)}\n`,
        );
        if (evaluated.shared.screenshot) {
          writeNewFile(join(caseOutDir, "shared", "iter-1.png"), evaluated.shared.screenshot);
        }
        saveArmArtifacts(join(caseOutDir, "repair"), evaluated.repair);
        saveArmArtifacts(join(caseOutDir, "resample"), evaluated.resample);

        const app = appFromTags(c.tags);
        const row: PairedCaseRepeatResult = {
          caseId: c.id,
          repeat,
          category: c.category,
          source: c.source,
          split: c.split,
          ...(app ? { app } : {}),
          status: "ok",
          sharedDraft: sharedRecord,
          repair: evaluated.repair,
          resample: evaluated.resample,
          durationMs: Math.round(performance.now() - tCase),
        };
        rows.push(row);
        console.log(
          `[${i + 1}/${selectedCases.length} r${repeat}] ${c.id} | repair primary=${evaluated.repair.best.primary} iters=${evaluated.repair.iterationsUsed} | resample primary=${evaluated.resample.best.primary} iters=${evaluated.resample.iterationsUsed}`,
        );
      } catch (err) {
        if (err instanceof BudgetExceededError || err instanceof PaidReferenceDisabledError) {
          throw err;
        }
        const durationMs = Math.round(performance.now() - tCase);
        const message = err instanceof Error ? err.message : String(err);
        const app = appFromTags(c.tags);
        rows.push({
          caseId: c.id,
          repeat,
          category: c.category,
          source: c.source,
          split: c.split,
          ...(app ? { app } : {}),
          status: "error",
          error: message,
          durationMs,
        });
        console.error(`[${i + 1}/${selectedCases.length} r${repeat}] ${c.id} | ERROR: ${message}`);
      }
    }

    if (args.delayMs > 0 && i < selectedCases.length - 1) {
      await delay(args.delayMs);
    }
  }

  const finishedAt = new Date();
  const meta: PairedRunMeta = {
    ...provenance,
    model: args.model,
    datasetVersion,
    split: args.split,
    final: args.final,
    paired: true,
    repeats,
    maxIterations: args.maxIterations,
    temperature,
    repairTemperature: temperature,
    resampleTemperature: temperature,
    targetScore: args.targetScore,
    renderMode,
    official: renderMode === "docker",
    graderVersion: GRADER_VERSION,
    supportsVision: args.supportsVision,
    delayMs: args.delayMs,
    bootstrapSeed: args.bootstrapSeed,
    bootstrapSamples: args.bootstrapSamples,
    startedAt: params.startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    ...(registry.budgetTracker.spentUsd > 0
      ? { paidSpendUsd: registry.budgetTracker.spentUsd }
      : {}),
  };

  const summary = summarizePairedRun(meta, rows);
  writeNewFile(join(outDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  printPairedSummary(summary);
  if (!meta.official) {
    console.warn(UNOFFICIAL_WARNING);
  }
  console.log(`Saved summary to ${repoRelative(join(outDir, "summary.json"))}`);
  return summary;
}

export { DEFAULT_BOOTSTRAP_SAMPLES, DEFAULT_BOOTSTRAP_SEED };
