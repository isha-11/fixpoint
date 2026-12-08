# ADR 0007: Composite scoring: not-applicable graders and the content gate
Status: Accepted · Date: 2026-12-07

## Context
The tokens and components graders are ratios. When a candidate has nothing for them to count, the ratio is 0 ÷ 0, and the A1 design doc gave no score for that case. An empty but valid answer (`export default () => null`) passes the compile and render gates, and axe finds nothing to flag, so a11y scores 1.0. If 0 ÷ 0 counted as 1.0, empty output would score 0.65 plus its visual score. This is the same "do-nothing agent" loophole that inflated τ-bench scores.

Neither simple rule fixes it on its own:
- **Score 0** fails valid references. An h1/p hero uses no DS components, so its composite drops to 0.80, under the 0.95 reference bar.
- **Not applicable** keeps those references passing, but empty output still scores on a11y and visual alone: about 0.53 if visual is 0.2 (assumption).

## Decision
- When tokens or components has nothing to count, it returns `applicable: false` and `score: null`. The composite drops its weight and renormalizes the remaining weights to sum to 1. `GradeReport.weights` records the effective weights.
- A content gate sits after compile and render. If the rendered DOM has no visible non-whitespace text and no interactive elements, the composite is 0 and `gatedBy` is `"content"`.
- Fixtures pin the behaviour: `composite/bad/empty.tsx` ≤ 0.1, `composite/bad/lorem-div.tsx` < 0.95, and `composite/good/no-components.tsx` ≥ 0.95.
- E03 reports a do-nothing baseline row per mode.

No grades have been recorded yet, so these rules are part of grader v1 rather than a bump.

**Amendment (2026-12-07, A1-M3).** Visual follows the same rule: with no reference or input screenshot to compare against, it returns `applicable: false` and `score: null`, and its weight is dropped. Every benchmark case has an image (synthetic: reference; real: input screenshot), so in practice this applies only to grader fixtures that test other graders.

## Consequences
- `GraderResult` gains `applicable` and a nullable `score`, and `gatedBy` gains `"content"`. Consumers (A2 runner, W1 leaderboard) must handle `score: null`.
- The gate catches empty pages but not text-only filler like `lorem-div.tsx`. That case is left to the visual and components graders, and the do-nothing and lorem fixtures show where it lands. If E03 shows lorem-style outputs scoring ≥ 0.5, revisit with a minimum-structure rule (A1 §10).
- The gate is our own proposal, not taken from a published benchmark. E01 states it as a limitation.
