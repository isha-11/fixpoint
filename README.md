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
pnpm bench:run --model gemini:gemini-3.5-flash-lite --limit 5 --delay-ms 4000 --local  # run FixpointBench slice
pnpm bench:compare --model gemini:gemini-3.5-flash-lite --budget 3 --limit 5 --local   # A/B compare fixed workflow vs. autonomous agent
pnpm workflow:run --model gemini:gemini-3.5-flash-lite --description "Login card" --out ./out  # run the generate-grade-repair loop
pnpm web:sync                                            # bundle evals/results + ref PNGs into apps/web/public/data
pnpm web:dev                                             # start the local FixpointBench showcase dev server
pnpm web:build                                           # build the static FixpointBench showcase into apps/web/dist
```

See [DECISIONS.md](./DECISIONS.md) for architecture constraints, grader contracts, and known gotchas.
