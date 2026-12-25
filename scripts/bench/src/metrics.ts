/**
 * Pass-rate metrics, exclusion-aware per-grader deltas, and a paired case bootstrap.
 * Failed drafts count as failures in pass metrics and are excluded from per-grader changes.
 */
import type { GradeReport, WeightedGrader } from "@fixpoint/graders";
import { WEIGHTED_GRADERS } from "@fixpoint/graders";

export const DEFAULT_BOOTSTRAP_SEED = 20261225;
export const DEFAULT_BOOTSTRAP_SAMPLES = 2000;

export interface Rate {
  count: number;
  n: number;
  pct: number;
}

export interface PassSnapshot {
  compiles: boolean;
  renders: boolean;
  a11yClean: boolean;
  primary: boolean;
}

export interface PassRates {
  n: number;
  compiles: Rate;
  renders: Rate;
  a11yClean: Rate;
  primary: Rate;
}

export interface GraderChange {
  count: number;
  meanInitial: number;
  meanBest: number;
  meanDelta: number;
}

export interface ExclusionReasonCount {
  reason: string;
  count: number;
}

export interface GraderChangeReport {
  graders: Partial<Record<WeightedGrader, GraderChange>>;
  included: number;
  excluded: number;
  excludedByReason: ExclusionReasonCount[];
}

export interface CandidateDraft {
  report?: GradeReport;
  compiled?: boolean;
  rendered?: boolean;
}

export interface BootstrapRepeat {
  repairPrimary: boolean;
  resamplePrimary: boolean;
}

export interface BootstrapCase {
  caseId: string;
  repeats: readonly BootstrapRepeat[];
}

export interface BootstrapInterval {
  estimate: number;
  ciLow: number;
  ciHigh: number;
  seed: number;
  samples: number;
  unit: "case";
  repeatsKeptTogether: true;
}

export function graderPass(
  report: GradeReport | undefined,
  grader: "compile" | "render" | "a11y",
): boolean {
  return report?.results.find((r) => r.grader === grader)?.pass === true;
}

export function passSnapshot(report: GradeReport | undefined): PassSnapshot {
  const compiles = graderPass(report, "compile");
  const renders = graderPass(report, "render");
  // A page that did not render cannot be a11y-clean, even if the a11y grader recorded a pass.
  const a11yClean = renders && graderPass(report, "a11y");
  return {
    compiles,
    renders,
    a11yClean,
    // Empty pages compile, render, and can be a11y-clean, but the content gate still closes.
    primary: compiles && renders && a11yClean && report?.gatedBy === undefined,
  };
}

export function emptyPassSnapshot(): PassSnapshot {
  return { compiles: false, renders: false, a11yClean: false, primary: false };
}

function rate(count: number, n: number): Rate {
  return { count, n, pct: n === 0 ? 0 : count / n };
}

export function summarizePassRates(snapshots: readonly PassSnapshot[]): PassRates {
  const n = snapshots.length;
  return {
    n,
    compiles: rate(snapshots.filter((s) => s.compiles).length, n),
    renders: rate(snapshots.filter((s) => s.renders).length, n),
    a11yClean: rate(snapshots.filter((s) => s.a11yClean).length, n),
    primary: rate(snapshots.filter((s) => s.primary).length, n),
  };
}

export function compiledAndRendered(draft: CandidateDraft): boolean {
  if (draft.report) {
    return graderPass(draft.report, "compile") && graderPass(draft.report, "render");
  }
  return draft.compiled === true && draft.rendered === true;
}

export function exclusionReason(initial: CandidateDraft, best: CandidateDraft): string | undefined {
  const initialCompile = initial.report
    ? graderPass(initial.report, "compile")
    : initial.compiled === true;
  const initialRender = initial.report
    ? graderPass(initial.report, "render")
    : initial.rendered === true;
  const bestCompile = best.report ? graderPass(best.report, "compile") : best.compiled === true;
  const bestRender = best.report ? graderPass(best.report, "render") : best.rendered === true;
  const reasons: string[] = [];
  if (!initialCompile) reasons.push("initial_compile_failed");
  if (!initialRender) reasons.push("initial_render_failed");
  if (!bestCompile) reasons.push("best_compile_failed");
  if (!bestRender) reasons.push("best_render_failed");
  if (reasons.length === 0) return undefined;
  return reasons.join("+");
}

export function graderScore(
  report: GradeReport | undefined,
  id: WeightedGrader,
): number | undefined {
  const result = report?.results.find((r) => r.grader === id);
  if (!result?.applicable || result.score === null) return undefined;
  return result.score;
}

export function summarizeGraderChanges(
  rows: readonly { initial: CandidateDraft; best: CandidateDraft }[],
): GraderChangeReport {
  const excludedByReason = new Map<string, number>();
  let included = 0;
  const sums: Record<WeightedGrader, { count: number; initial: number; best: number }> = {
    visual: { count: 0, initial: 0, best: 0 },
    a11y: { count: 0, initial: 0, best: 0 },
    tokens: { count: 0, initial: 0, best: 0 },
    components: { count: 0, initial: 0, best: 0 },
  };

  for (const row of rows) {
    const reason = exclusionReason(row.initial, row.best);
    if (reason) {
      excludedByReason.set(reason, (excludedByReason.get(reason) ?? 0) + 1);
      continue;
    }
    included++;
    for (const id of WEIGHTED_GRADERS) {
      const initial = graderScore(row.initial.report, id);
      const best = graderScore(row.best.report, id);
      if (initial === undefined || best === undefined) continue;
      sums[id].count++;
      sums[id].initial += initial;
      sums[id].best += best;
    }
  }

  const graders: Partial<Record<WeightedGrader, GraderChange>> = {};
  for (const id of WEIGHTED_GRADERS) {
    const s = sums[id];
    if (s.count === 0) continue;
    graders[id] = {
      count: s.count,
      meanInitial: s.initial / s.count,
      meanBest: s.best / s.count,
      meanDelta: (s.best - s.initial) / s.count,
    };
  }

  const excluded = rows.length - included;
  return {
    graders,
    included,
    excluded,
    excludedByReason: [...excludedByReason.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([reason, count]) => ({ reason, count })),
  };
}

/** Deterministic 32-bit PRNG. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawCaseClusters<T>(clusters: readonly T[], rng: () => number): T[] {
  if (clusters.length === 0) return [];
  const drawn: T[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const idx = Math.floor(rng() * clusters.length);
    drawn.push(clusters[idx] as T);
  }
  return drawn;
}

function primaryDelta(cases: readonly BootstrapCase[]): number {
  let repair = 0;
  let resample = 0;
  let n = 0;
  for (const c of cases) {
    for (const repeat of c.repeats) {
      repair += repeat.repairPrimary ? 1 : 0;
      resample += repeat.resamplePrimary ? 1 : 0;
      n++;
    }
  }
  return n === 0 ? 0 : (repair - resample) / n;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx] as number;
}

/**
 * Paired bootstrap of repair minus resample on the primary pass metric.
 * Resamples cases with replacement and keeps every repeat of a case together.
 */
export function pairedCaseBootstrap(
  cases: readonly BootstrapCase[],
  opts: { seed?: number; samples?: number } = {},
): BootstrapInterval {
  const seed = opts.seed ?? DEFAULT_BOOTSTRAP_SEED;
  const samples = opts.samples ?? DEFAULT_BOOTSTRAP_SAMPLES;
  const estimate = primaryDelta(cases);
  if (cases.length === 0 || samples < 1) {
    return {
      estimate,
      ciLow: estimate,
      ciHigh: estimate,
      seed,
      samples,
      unit: "case",
      repeatsKeptTogether: true,
    };
  }

  const rng = mulberry32(seed);
  const diffs: number[] = [];
  for (let i = 0; i < samples; i++) {
    diffs.push(primaryDelta(drawCaseClusters(cases, rng)));
  }
  diffs.sort((a, b) => a - b);
  return {
    estimate,
    ciLow: percentile(diffs, 0.025),
    ciHigh: percentile(diffs, 0.975),
    seed,
    samples,
    unit: "case",
    repeatsKeptTogether: true,
  };
}
