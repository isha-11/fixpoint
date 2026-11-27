---
description: Refine an OUTLINE design doc to EXACT from the current codebase
argument-hint: <ID e.g. A3>
---
Refine docs/design/$ARGUMENTS.md from OUTLINE to EXACT. Do not write product code in this command.

1. Read CLAUDE.md, ROADMAP.md, docs/design/_TEMPLATE.md, docs/design/$ARGUMENTS.md, the upstream design docs it requires, and the relevant ADRs.
2. Inspect the code for every contract this component consumes (types, paths, span names, CLI commands). Replace each "TBD from …" with exact contracts copied from code, with file paths.
3. Verify current versions and APIs of every tool named in the doc against official docs. Record changes in §10 with the date. Update §0 Related work & standards: only prior work, standards and method sources, each with its relationship; every link opened.
4. Fill §5 milestones with tasks, testable acceptance criteria (command → expected result) and "Emits: EXX".
5. Fill §6 baselines from evals/results where they exist (cite the runId).
6. Keep the template structure; set "Detail: EXACT". Open questions go in §10, each with a default. Propose an ADR for any cross-cutting decision.

Output: the updated doc and a summary of at most 5 lines covering what changed.
