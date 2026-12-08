/**
 * Gated composite (A1 §4, ADR 0007).
 * 1. compile fails → 0, gatedBy "compile"; else render fails → 0, gatedBy "render".
 * 2. Content gate: the rendered page has no visible non-whitespace text and no visible
 *    interactive element → 0, gatedBy "content".
 * 3. Otherwise Σ weight × score over visual, a11y, tokens, components, where a not-applicable
 *    grader's weight is dropped and the rest are renormalized to sum to 1.
 */
import type { ContentProbe } from "@fixpoint/render-harness";
import { COMPOSITE_WEIGHTS, SCORE_DECIMALS } from "./config.js";
import {
  type GatedBy,
  type GraderId,
  type GraderResult,
  WEIGHTED_GRADERS,
  type WeightedGrader,
} from "./types.js";

export type Weights = Record<WeightedGrader, number>;

export function effectiveWeights(results: GraderResult[]): Weights {
  const applicable = (id: WeightedGrader) => results.find((r) => r.grader === id)?.applicable;
  const kept = WEIGHTED_GRADERS.filter((id) => applicable(id));
  const sum = kept.reduce((s, id) => s + COMPOSITE_WEIGHTS[id], 0);
  const weights = { visual: 0, a11y: 0, tokens: 0, components: 0 };
  for (const id of kept) weights[id] = sum > 0 ? COMPOSITE_WEIGHTS[id] / sum : 0;
  return weights;
}

/** True when the content gate closes (nothing visible to grade). Unknown → open. */
export function contentGateCloses(content: ContentProbe | undefined): boolean {
  return content?.ok === true && content.visibleTextLength === 0 && content.interactiveCount === 0;
}

const round = (x: number) => {
  const f = 10 ** SCORE_DECIMALS;
  return Math.round(x * f) / f;
};

export function composite(
  results: GraderResult[],
  content: ContentProbe | undefined,
): { composite: number; gatedBy?: GatedBy; weights: Weights } {
  const weights = effectiveWeights(results);
  const passed = (id: GraderId) => results.find((r) => r.grader === id)?.pass === true;
  if (!passed("compile")) return { composite: 0, gatedBy: "compile", weights };
  if (!passed("render")) return { composite: 0, gatedBy: "render", weights };
  if (contentGateCloses(content)) return { composite: 0, gatedBy: "content", weights };
  let total = 0;
  for (const id of WEIGHTED_GRADERS) {
    const score = results.find((r) => r.grader === id)?.score;
    if (score !== null && score !== undefined) total += weights[id] * score;
  }
  return { composite: Math.min(1, round(total)), weights };
}
