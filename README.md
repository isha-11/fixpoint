# Fixpoint

A design-system-aware UI generator and benchmark (**FixpointBench**).

- **Agent:** takes a screenshot and/or description and produces React/TSX using shadcn/ui via a `generate → render → grade → repair` loop.
- **FixpointBench:** deterministic evaluation suite measuring whether generated UI compiles, renders, meets WCAG accessibility rules, uses design-system components and tokens, and matches the target visually.

## Layout

```text
packages/
  ds-adapter/       shadcn/ui registry snapshot, DTCG tokens, CSS/theme adapter
  render-harness/   TSX bundler + Playwright/Docker sandbox renderer
  graders/          compile, render, a11y, components, tokens, visual, composite
  providers/        provider registry, fallback policy, paid-reference budget cap
  workflow/         fixed generate -> render -> grade -> repair loop + CLI
apps/
  web/              static FixpointBench showcase & repair playback UI
scripts/
  bench/            CLI: grade, validate, freeze
evals/
  datasets/v0.1.0/  120 benchmark cases (100 synthetic + 20 real) + screenshots + refs
  fixtures/         known-good / known-bad grader test fixtures
```

## Results & Key Findings

> **Status: dev smoke test, not a benchmark result.** Every number below is one model
> (`gemini:gemini-3.5-flash-lite`), the 8-case `--smoke` dev set, one run per configuration, and
> `--local` rendering on host fonts. DECISIONS.md makes Docker the only valid mode for benchmark
> results, and runners now stamp `official: false` on `--local` output. Earlier headline numbers
> (`+0.20` to `+0.29` from the repair loop) were measured with grader `1.0.0`, whose raw-SSIM
> loophole is documented below, and are withdrawn.

- **What the repair loop fixes is code, not looks.** On the smoke set (grader `1.1.0`), mean composite went from `0.578` (iteration 1) to `0.741` (best of 3). Per grader, accessibility rose from `0.75` to `0.93`, tokens and components reached about `1.0`, and one case was rescued from a compile failure. Visual similarity barely moved (`0.29 -> 0.32` mean; flat on 6 of 8 cases). Rescoring the same screenshots with `ssim-fg-v2` gives the same picture. About `0.02` of the gain is best-of-3 selection: the final iteration averages `0.723`.
- **Fixed workflow vs. autonomous agent: no detectable difference.** A 4-case run favoured the fixed loop (`0.739` vs `0.645`), but the 8-case run an hour later was a tie (`0.728` fixed vs `0.732` agent; agent 4 wins, fixed 1, 3 ties). Run-to-run noise is larger than either gap: the same case (`real-0001`) scored `0.743`, `0.664` and `0.699` for the fixed loop across three runs with identical settings. That comparison was also not like-for-like: the agent got no candidate screenshot and graded 19 candidates to the fixed loop's 24. Both are now fixed in `bench:compare`. The fixed loop stays the default because the agent has not beaten it, not because it lost.
- **The visual grader overcorrected, and was fixed again.** `ssim-fg-v1` (`1.1.0`) closed raw SSIM's loophole (blank pages scoring `0.94`), but its exact 16×16 tile matching scored near-perfect renders like a blank page: syn-0041's near-match got `0.39`, blank `0.28`. `ssim-fg-v2` (`1.2.0`) compares 4× downsampled grayscale tiles, searches ±32px offsets, and segments each image against its own background. On the same stored screenshots, blank pages now score `0.02-0.27` and model outputs `0.39-0.78`, with `50/50` grader fixtures passing. Whether v2 ranks screens the way a person does is still unchecked: run `pnpm bench:review`.

## Quick start

Requires Node >= 22, pnpm 12, and Docker (for sandboxed renders).

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
pnpm lint
```

### Common commands

```bash
pnpm ds:inspect                                          # inspect shadcn/ui adapter counts
pnpm harness:image                                       # build the Docker render sandbox
pnpm harness:acceptance                                  # verify sandbox isolation & determinism
pnpm bench:validate --local                              # run grader fixtures (omit --local for Docker)
pnpm bench:grade --case syn-0001 --file candidate.tsx    # grade one candidate TSX file
pnpm bench:freeze                                        # create dev/heldout split + sha256 manifest
pnpm bench:run --model gemini:gemini-3.5-flash-lite --smoke --delay-ms 4000            # run the 8-case smoke set (Docker; add --local for dev-only runs)
pnpm bench:run --model gemini:gemini-3.5-flash-lite --smoke --strategy resample --temperature 0.8  # no-feedback best-of-N control
pnpm bench:compare --model gemini:gemini-3.5-flash-lite --budget 3 --smoke             # A/B compare fixed workflow vs. autonomous agent
pnpm bench:review --run evals/results/<run>                                            # write a blind side-by-side rating sheet (review.html)
pnpm bench:review --run evals/results/<run> --ratings ratings.json                     # Spearman agreement: human ratings vs. visual/composite
pnpm workflow:run --model gemini:gemini-3.5-flash-lite --description "Login card" --out ./out  # run the generate-grade-repair loop
pnpm web:sync                                            # bundle evals/results + ref PNGs into apps/web/public/data
pnpm web:dev                                             # start the local FixpointBench showcase dev server
pnpm web:build                                           # build the static FixpointBench showcase into apps/web/dist
```

See [DECISIONS.md](./DECISIONS.md) for architecture constraints, grader contracts, and known gotchas.
