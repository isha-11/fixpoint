/**
 * a11y grader: axe-core in the rendered page (harness probe step), WCAG 2.2 AA tags.
 * Pass = no critical or serious violation. Score = max(0, 1 − Σw/10), one weight per violated
 * rule (critical 4, serious 3, moderate 2, minor 1; a rule without an impact counts as minor).
 */
import type { AxeProbe } from "@fixpoint/render-harness";
import { A11Y_BLOCKING_IMPACTS, A11Y_DIVISOR, A11Y_IMPACT_WEIGHTS } from "./config.js";
import type { GraderResult } from "./types.js";

export function gradeA11y(probe: AxeProbe | undefined): GraderResult {
  if (!probe?.ok) {
    return {
      grader: "a11y",
      applicable: true,
      pass: false,
      score: 0,
      details: { error: probe ? probe.error : "axe did not run (no rendered page)" },
      durationMs: probe?.durationMs ?? 0,
    };
  }
  let penalty = 0;
  const byImpact: Record<string, number> = {};
  for (const v of probe.violations) {
    const impact = v.impact ?? "minor";
    penalty += A11Y_IMPACT_WEIGHTS[impact];
    byImpact[impact] = (byImpact[impact] ?? 0) + 1;
  }
  const blocking = probe.violations.filter((v) => A11Y_BLOCKING_IMPACTS.has(v.impact ?? "minor"));
  return {
    grader: "a11y",
    applicable: true,
    pass: blocking.length === 0,
    score: Math.max(0, (A11Y_DIVISOR - penalty) / A11Y_DIVISOR),
    details: {
      engine: probe.engine,
      tags: probe.tags,
      violations: probe.violations,
      byImpact,
      passes: probe.passes,
      incomplete: probe.incomplete,
    },
    durationMs: probe.durationMs,
  };
}
