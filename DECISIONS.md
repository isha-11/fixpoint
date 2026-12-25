# Decisions & Contracts

Load-bearing choices and gotchas carried forward so we don't re-litigate or re-discover them.

## Architecture

- **Deterministic graders first.** Primary graders (`compile`, `render`, `a11y`, `components`, `tokens`, `visual`) are deterministic and tested against known-good/known-bad fixtures. Any LLM judge must be calibrated against human labels and is never the sole gate.
- **Workflow before agent.** Build a fixed `generate → render → grade → repair` loop first. Only adopt an autonomous agentic loop if it beats the fixed workflow on the same call budget. Tested on `gemini:gemini-3.5-flash-lite` with `budget=3` (`pnpm bench:compare`, `ssim-fg-v1`): the fixed workflow beat the autonomous tool-calling agent (`0.7392` vs. `0.6450` mean composite, `3-1` record, `155.4s` vs. `226.8s`), so the fixed loop remains the default.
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

- **Sparse/light page visual grading (`ssim-fg-v1`).** Raw global SSIM was weak on sparse/light pages (empty or plain-filler outputs could score >0.92 against sparse light references). In `GRADERS_VERSION 1.1.0`, the visual grader was upgraded to `ssim-fg-v1`, combining global SSIM (0.30) with foreground-aware 16×16 tile SSIM (0.50) and foreground layout IoU (0.20) to close the sparse-light-page loophole deterministically on CPU.
- **shadcn neutral contrast.** `text-muted-foreground` on `bg-muted` fails WCAG AA color-contrast in axe.
- **Dataset v0.1.0 status.** Frozen with `evals/datasets/v0.1.0/manifest.json` (`seed: 20261207`, sha256 hashes over all 340 dataset files). Contains 100 synthetic cases (verified 0 pixel drift over 5 Docker renders, composite 1.0) and 20 real cases (MIT-licensed open-source app screenshots) split **40 dev / 80 heldout** (`33 syn + 7 real` dev, `67 syn + 13 real` heldout) to narrow heldout 95% CIs (`±15 pts → ±11 pts`). Real cases are group-split by app (`license.sourceUrl`) with zero cross-split leakage: `gitea` (4) + `uptime-kuma` (3) in `dev`, and `actual` (4) + `umami` (5) + `dashy` (1) + `excalidraw` (3) untouched in `heldout` (`heldout` by protocol in the public repo — runners refuse heldout cases without `--final`). Includes a fixed 8-case dev smoke set (`smokeDev` in `manifest.json`, 1 per category) runnable via `--smoke` in `bench:run` and `bench:compare`.
