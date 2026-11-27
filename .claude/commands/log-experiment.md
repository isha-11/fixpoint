---
description: Write an experiment report with recomputed numbers and generated charts
argument-hint: <EXX e.g. E04>
---
Log experiment $ARGUMENTS.

1. Find $ARGUMENTS in its design doc (§8) and in ROADMAP.md.
2. Locate its results in evals/results/. If the required runs are missing or N < 3, stop and report the exact run command needed. Never estimate numbers.
3. Recompute every metric from raw JSONL with a committed script (scripts/experiments/). Report mean ± std and N.
4. Write experiments/$ARGUMENTS-<slug>.md: Hypothesis · Setup (models + versions, dataset/grader/prompt versions, runs, date) · Metric · Result (table) · Chart · Limitations · Next · Results files (runIds).
5. Generate charts by script into experiments/assets/$ARGUMENTS-*.png (labeled axes, units, error bars where applicable). Record UI experiments with Playwright.
6. Re-run the scripts and confirm every number in the report matches.
7. Update ROADMAP.md (Experiment index → logged).

Output: file paths + the key finding in one sentence.
