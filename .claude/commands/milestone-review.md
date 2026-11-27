---
description: Quality gate: check a milestone against its acceptance criteria and the design doc's DoD
argument-hint: <ID> <M#>  e.g. A2 M3
---
Review milestone $ARGUMENTS strictly.

1. Read CLAUDE.md, ROADMAP.md and the design doc; identify the milestone's tasks, acceptance criteria and emitted experiments.
2. Run every acceptance command and capture the actual output.
3. Check:
   - tests green (`pnpm test`, plus e2e if UI)
   - stayed within "Owns" folders; contract changes recorded (ADR or ROADMAP decision)
   - evaluation methodology (baseline, heldout untouched unless `--final`, N ≥ 3, mean ± std, versions recorded)
   - guardrails in §7 have proving tests
   - for UI: the CLAUDE.md quality bar (axe, keyboard, CLS, Lighthouse)
   - no secrets in code or logs; .env.example updated
   - README sections for this milestone exist
4. Output: | Criterion | Expected | Actual | Pass/Fail | Evidence |
5. Any failure: list fixes in priority order; do not mark done.
6. All pass: append "<ID>-<M#> done <date> <commit>" to ROADMAP.md, tag `<ID>-<M#>-done`; if it's the last milestone, verify the DoD and set the design doc Status to Accepted.
