# Decisions & Contracts

Load-bearing choices and gotchas carried forward so we don't re-litigate or re-discover them.

> **Project status (2026-12-26): finished experiment, published as is.** Current results are in the [README](./README.md) and [`evals/reported`](./evals/reported).
>
> **Withdrawn claims.** Older commits and earlier versions of these docs say that the repair loop improves composite scores by `+0.20` to `+0.29`, and that the fixed workflow beats the autonomous agent. Don't rely on either. The first came from grader `1.0.0`, whose visual score could be fooled by blank pages, on unsandboxed `--local` renders. The second came from 4 cases in one run and did not hold up at 8 cases.

## Architecture

- **Deterministic graders first.** Primary graders (`compile`, `render`, `a11y`, `components`, `tokens`, `visual`) are deterministic and tested against known-good/known-bad fixtures. Any LLM judge must be calibrated against human labels and is never the sole gate.
- **Workflow before agent.** Build a fixed `generate → render → grade → repair` loop first. Only adopt an autonomous agentic loop if it beats the fixed workflow on the same call budget. Status: not beaten, so the fixed loop remains the default. The first `bench:compare` (4 cases) favoured fixed (`0.739` vs `0.645`); the 8-case `--smoke` rerun was a tie (`0.728` vs `0.732`). Both were `--local`, one run each, on one model, and run-to-run noise on a single case reached `0.08`. Neither supports "fixed beats agent". Those runs also gave the agent no candidate screenshot and fewer graded candidates (19 vs 24). `evaluate_candidate` now returns the screenshot (`--no-agent-screenshot` reproduces the old setup), and `comparison.json` records evaluations per arm. A later 8-case Docker run with the screenshot fix was also inconclusive (`0.835` fixed vs `0.803` agent; agent 4 wins, fixed 3, 1 tie; one run; its `fixed_wins` label only means the mean differed by at least `0.01`). A verdict needs Docker renders, at least 3 repeats and a second model family.
- **Benchmark numbers are Docker-only.** `bench:run` and `bench:compare` stamp `official` and `graderVersion` into result metadata; `--local` output is `official: false` and must not be quoted as a benchmark result (host fonts differ from the pinned Docker fonts the references were rendered with).
- **Attribute gains, do not just report them.** `bench:run` reports per-grader iteration-1-vs-best deltas and the final-iteration composite (`best - last` is the best-of-N selection effect). `--strategy resample --temperature > 0` is the no-feedback control: same call budget, independent samples, same selection. `--paired` is the better version of that control, because both arms start from the same first draft. Its one Docker run (8 cases, one small model) is the result in the README.
- **Free/local models by default.** Product and benchmark run on free tiers and local models. Paid frontier reference models are opt-in behind `PAID_REFERENCE=1` with a budget cap. Benchmarks pin exact model IDs (no fallback chains); fallback chains are app-mode only.
- **Sandboxed execution.** Generated TSX is untrusted and renders in Docker (`--network none`, read-only FS, 1 GiB RAM, 10 s browser timeout, non-root, CSP `connect-src 'none'`). `render({ mode: "local" })` is unsandboxed and for dev/tests only.
- **Provider layer.** Vercel AI SDK for LLM providers and streaming.

## Grader & harness contracts

- **Not-applicable weights.** If `tokens`, `components`, or `visual` has nothing to measure, it returns `applicable: false, score: null` (`pass: true`). Its weight is dropped and remaining weights are renormalized (`GradeReport.weights` records the effective weights).
- **Content gate.** After `compile` and `render`, if the rendered DOM has no visible text and no interactive elements, composite is `0` with `gatedBy: "content"`. This prevents the "do-nothing" loophole (`export default () => null`).
- **Accessibility scoring.** `a11y` counts each violated axe rule once by impact (not per DOM node).
- **Candidate contract.** A candidate must default-export a React component. Allowed imports: `@/components/ui/*`, `@/lib/utils`, `@/hooks/*`, React, `lucide-react`, and third-party packages used by the vendored shadcn components. Relative paths, Node built-ins, `?raw`, and `import.meta` fail the build.
- **Deterministic rendering.** Production React bundle, Playwright fake clock frozen at `2026-01-15T10:30Z` + 3 s virtual time, viewport-only PNG (`1280×800` desktop, `390×844` mobile, DPR 1), and pinned Liberation/Noto/WenQuanYi fonts inside Docker.
- **Versioning.** `graderVersion` embeds `HARNESS_VERSION`. Re-syncing vendored shadcn (`pnpm ds:sync`) changes what graders measure and requires bumping `graderVersion`.

## Known gotchas

- **Sparse/light page visual grading (`ssim-fg-v1`, superseded by v2 below).** Raw global SSIM was weak on sparse/light pages (empty or plain-filler outputs could score >0.92 against sparse light references). In `GRADERS_VERSION 1.1.0`, the visual grader was upgraded to `ssim-fg-v1`, combining global SSIM (0.30) with foreground-aware 16×16 tile SSIM (0.50) and foreground layout IoU (0.20) to close the sparse-light-page loophole deterministically on CPU.
- **`ssim-fg-v1` false negatives → `ssim-fg-v2` (`GRADERS_VERSION 1.2.0`).** v1 compared exact pixel tiles, so a 24px padding shift or a font swap scored almost like a wrong layout. A near-perfect syn-0041 render scored `0.39` against `0.28` for blank, and foreground SSIM was `0.02-0.13` on every smoke case. v2 keeps the weights (global 0.30 / foreground 0.50 / layout 0.20) but computes the tile terms on 4×-downsampled grayscale with 32px tiles, takes each tile's best SSIM within ±32px (4px step), scores both directions (missing and extra content), and segments each image against its own page background. A tile only earns credit from a foreground window in the other image, so blank and filler still score ~0 on the tile terms. Not yet validated against human judgement: rate a run with `pnpm bench:review` before trusting v2 rankings.
- **Known visual-grader limits (v2).** Whole blocks moved more than ~32px are still penalized like layout errors (syn-0074: the right card placed 100px lower scores `0.41`). Page-background tint differences only affect the global SSIM term. Real-case references are not shadcn-styled, so a faithful design-system conversion (e.g. Gitea's blue buttons becoming neutral primary) loses visual points the tokens/components graders reward.
- **shadcn neutral contrast.** `text-muted-foreground` on `bg-muted` fails WCAG AA color-contrast in axe.
- **Dataset v0.1.0 status.** Frozen with `evals/datasets/v0.1.0/manifest.json` (`seed: 20261207`, sha256 hashes over all 340 dataset files). Contains 100 synthetic cases (verified 0 pixel drift over 5 Docker renders, composite 1.0) and 20 real cases (MIT-licensed open-source app screenshots) split **40 dev / 80 heldout** (`33 syn + 7 real` dev, `67 syn + 13 real` heldout) to narrow heldout 95% CIs (`±15 pts → ±11 pts`). Real cases are group-split by app (`license.sourceUrl`) with zero cross-split leakage: `gitea` (4) + `uptime-kuma` (3) in `dev`, and `actual` (4) + `umami` (5) + `dashy` (1) + `excalidraw` (3) untouched in `heldout` (`heldout` by protocol in the public repo — runners refuse heldout cases without `--final`). Includes a fixed 8-case dev smoke set (`smokeDev` in `manifest.json`, 1 per category) runnable via `--smoke` in `bench:run` and `bench:compare`.

## Limits of the reported results

- The 8-screen comparison is one small model and one run. The route with feedback used about 247,000 tokens, against 168,000 without.
- The three Claude Opus 5.6 pages were scored outside Docker. None of them passed the visual check. The small model didn't get the UI skill, so the result doesn't show whether the skill or the model made the difference.
- On those pages, Fixpoint missed a page that scrolls sideways on a phone and cuts off the account menu, and buttons such as Star and Fork that do nothing.
- It doesn't test phone layouts, clicks, or loading and error states.
- Automated accessibility rules catch only some accessibility problems.
- The visual score hasn't been checked against human judgement.
- The token check rewards using design-system colours even when they are the wrong colours.
- The 80 held-back screens have not been used for any result.
- Fixpoint hasn't been compared with other tools.
