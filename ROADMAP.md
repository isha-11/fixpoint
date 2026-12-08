# Roadmap

## Phases
| Phase | Component | Design doc | Status |
|---|---|---|---|
| 1 | A1 Benchmark: dataset + graders | docs/design/A1.md | in progress (M1, M2 done) |
| 2 | A2 Agent loop, providers, runner | docs/design/A2.md | not started |
| 3 | W1 Site: leaderboard + hub | docs/design/W1.md | not started |
| 4 | A4 Agent UX | docs/design/A4.md | not started |
| 5 | A3 Retrieval | docs/design/A3.md | not started |
| 6 | A5 Observability + feedback loop | docs/design/A5.md | not started |
| 7 | A6 Routing, caching, quotas | docs/design/A6.md | not started |
| 8 | A7 CI gate + durable jobs | docs/design/A7.md | not started |
| 9 | A8 Sandbox + injection suite | docs/design/A8.md | not started |
| 10 | B1 MCP server | docs/design/B1.md | not started |
| 11 | B2 MCP App | docs/design/B2.md | not started |

## Milestones log
(append: `A1-M1 done YYYY-MM-DD <commit>`)
- A1-M1 done 2026-12-04 0be6c2a: monorepo (pnpm 12 / Turborepo / TS 7 / Vitest 5 / Biome 2.6) + `@fixpoint/ds-adapter` (shadcn/ui: 331 components from 61 modules, 122 DTCG tokens; DTCG 2025.10 export validates). Acceptance: `pnpm build && pnpm test` green (122 tests), `pnpm ds:inspect` prints counts. Milestone review failed first on licensing (vendored shadcn/ui shipped without its MIT notice; no root LICENSE); fixed in 0be6c2a.
- A1-M2 done 2026-12-04 95dd1d5: `@fixpoint/render-harness`, which mounts a TSX string with shadcn/ui via Vite 8 + Tailwind 4.3.5 and renders it in Playwright 1.65.2 / Chromium 159.0.8154.6. The Docker image (`fixpoint/render-harness:0.1.0`) uses a base pinned by digest, bundled fonts, `--network none`, a read-only FS, 1 GB memory, a 10 s timeout and a non-root user. Acceptance: `pnpm harness:acceptance` passed 12/12 in Docker (`packages/render-harness/acceptance/report.docker.json`):
  - 3 references × 5 renders → pixel diff 0
  - `fetch()`, `sendBeacon` and an external `<img>` are blocked by CSP and logged; navigation is blocked by the router and logged
  - infinite loops in render and in an effect → `timeout` after about 11 s
  - container probes: no network, `EROFS`, uid 1001, 1 GiB cap; a memory bomb → `crash`; `/etc/passwd?raw` import → `build-error`

  `pnpm build && pnpm typecheck && pnpm test && pnpm lint` green (ds-adapter 122 tests, render-harness 42; 16 more with `FIXPOINT_DOCKER_TESTS=1`).

## Decided
- Names: Fixpoint / FixpointBench / @fixpoint · Design system: shadcn/ui, with Carbon added in dataset v0.2
- A1-M1 (2026-12-03), contract interpretations. The `DesignSystemAdapter` signatures are unchanged; these fix the meaning of its fields:
  - shadcn/ui is vendored as a committed snapshot of the live registry (new-york-v4 style, neutral theme). Adapter `version` = `<shadcn CLI>+<style>.<theme>.<content hash>`. Running `ds:sync` again changes what graders measure, so it requires a `graderVersion` bump.
  - `rawEquivalents()` keys are `tag` or `tag[attr=value]` (e.g. `input[type=checkbox]` → `Checkbox`); the most specific key wins. Only 1:1 replacements are listed.
  - `isTokenValue()` takes the utility-class value after the prefix (`primary`, `4`, `[13px]`) or a CSS value from `style`. Only shadcn semantic colors count as color tokens; Tailwind palette colors (`red-500`, `white`) count as hardcoded. Spacing steps are any multiple of 0.25 (checked against the Tailwind 4.3.5 compiler).
  - DTCG export layout: `color.light|dark.*`, `radius.*` (computed from `--radius` × shadcn's multipliers), `spacing.unit`, `font.*`, `shadow.*`. Tailwind `tracking-*` is omitted because it is defined in `em`, which DTCG dimensions cannot express.
  - There is no official JSON Schema for DTCG 2025.10, so "validates against the spec structure" means passing `validateDtcg`. That validator encodes the format and color modules and rejects `$extends` as unsupported.
- A1-M2 (2026-12-04), render-harness interpretations. M3 graders build on these. Details are in `packages/render-harness/README.md`.
  - **Candidate contract**:
    - The module must default-export a React component.
    - Allowed imports: DS aliases (`@/components/ui/*`, `@/lib/utils`, `@/hooks/*`) and an allowlist of packages (React, lucide-react, and every third-party package the vendored components use).
    - Anything else fails the build: relative paths, Node built-ins, `?raw`, `import.meta`.
  - **"10s timeout"** applies to the browser phase, where candidate code runs. Bundling never runs candidate code and has its own 30 s cap. The host kills the container at 30 + 10 + 20 s, and an in-container backstop exits earlier.
  - **Render window**: after mount, the page's fake timers advance 3 s of *virtual* time (Playwright clock, `Date` frozen at 2026-01-15T10:30Z), then the screenshot is taken. The render grader's "within 3s" means this window.
  - **Screenshot**: viewport-sized PNG at deviceScaleFactor 1; content below the fold is not captured. The full DOM is returned.
  - **Production React**: the page is bundled in production mode, so React dev warnings (e.g. missing `key`) do not reach `console`.
  - **Network blocked in three layers**:
    - the page CSP (`connect-src 'none'`, no external sources)
    - a Playwright router that aborts every request outside the harness origin (this layer catches navigations)
    - Docker `--network none`

    The CSP and router layers log each block in `blockedRequests`.
  - **Fonts**: `FONTCONFIG_FILE` restricts Chromium to fonts copied out of the pinned base image: Liberation Sans/Serif/Mono, Noto Color Emoji and WenQuanYi Zen Hei. Generic families and Arial/Helvetica/Times/Courier map to Liberation, and any family that isn't installed falls back to Liberation Sans.
  - **ds-adapter dependencies**: `shadcn`, `tailwindcss` and `tw-animate-css` moved to ds-adapter `dependencies`, because `generated/globals.css` (`harness.cssEntry`) imports them at runtime. The adapter interface is unchanged.
- A1 composite rules (2026-12-07, ADR 0007), decided before M3:
  - Tokens and components return not applicable (`applicable: false`, `score: null`) when there is nothing to count. Their weight is dropped and the rest renormalized; `GradeReport.weights` records the effective weights.
  - Content gate: no visible text and no interactive elements → composite 0, `gatedBy: "content"`.
  - E02 adds DreamSim as a candidate metric. E03 adds a do-nothing baseline row.
- A1 grader and harness decisions (2026-12-07), before M3/M4:
  - Render grader: CSP `console.error` messages that match a `blockedRequests` entry are ignored; network attempts are reported in `details.networkAttempts`, outside the composite.
  - axe runs through a probe step in the render job, in the same page, before the browser closes. This changes the render job contract.
  - `graderVersion` includes `HARNESS_VERSION`: any harness change is a grader change.
  - The compile grader uses TypeScript 7 `tsc`; ts-morph only parses.
  - Stabilization steps are added only when a reference drifts in `bench:render-refs` (5 renders each).
  - Screenshots stay viewport-only; `bench:check-dataset` warns on references taller than their viewport.
  - The M6 baseline prompt gives "use shadcn/ui" plus component names and import paths (no props), identical for every model. A3 measures what more context adds.

## Concerns recorded (proceeded with defaults)
- **pnpm 12 supply-chain policy.**
  - pnpm 12 blocks dependency build scripts by default; `allowBuilds` in `pnpm-workspace.yaml` allows esbuild only.
  - pnpm also added `minimumReleaseAgeExclude` for Biome 2.6.10, which is newer than its release-age window. Drop that exclusion once Biome 2.6.10 is past the window.
  - Corepack is not bundled with Node 25+, so pnpm was installed with `npm i -g pnpm@12.26.0`.
- **Biome scope.** Biome 2.6 also formats Markdown. `*.md` is excluded so docs stay as authored.
- **Catalog docs.** `ComponentSpec.docs` and `examples` are empty. The registry index has per-component docs links, so fill them before A3 retrieval.
- **One unexplained local-mode crash.** The first host-Chromium run of the Vitest suite on Windows returned `crash` for a reference render. It did not recur in 7 later full-suite runs, and Docker was never affected. The test assertion now includes `r.error`, so a recurrence will say why.
- **Docker image install scope.** The Dockerfile installs `--filter "@fixpoint/render-harness..." --filter fixpoint`, which also brings in root devDependencies (Biome, Turbo, TypeScript). The COPY lines name each package.json explicitly, so revisit them when new workspace packages land. The image is 4.69 GB on disk (1.23 GB compressed content), mostly the Playwright base (3.65 GB).
- **Local render mode is unsandboxed.** `render({ mode: "local" })` exists for development and tests only. M3's `bench:grade` must use Docker.

## Decisions (pending → ADR or "Decided" entry when made)
Each item is deferred until the point where work can't continue without it. "Decide by" names that point. Ordered by when they block.

| Item | Options | Decide by |
|---|---|---|
| CI Node version | CLAUDE.md says Node 22 LTS; the dev machine runs Node 26.13.0 and `engines` is `>=22`. (a) pin 22 LTS in `.nvmrc` · (b) pin the current LTS | before A7 (when CI lands) |
| Design-system wiring in the adapter contract | The render harness maps shadcn's import aliases by adapter id in `packages/render-harness/src/profile.ts`, because the contract has no module-resolution field. `isTokenValue`'s `raw` is a Tailwind utility value, but Carbon styles through props, SCSS and `--cds-*` variables. Both need a contract change (ADR) | before dataset v0.2 (Carbon) |
| Eval store | Braintrust vs Langfuse | after A2 |
| Durable jobs | Inngest vs Trigger.dev | before A7 |
## ADR index
| # | Title | Status |
|---|---|---|
| 0001 | Record architecture decisions | Accepted |
| 0002 | Free and local models only; paid reference for experiments | Accepted |
| 0003 | Deterministic graders first; calibrated judges only | Accepted |
| 0004 | Fixed workflow before an autonomous agent | Accepted |
| 0005 | Monorepo with pnpm + Turborepo; Vercel AI SDK | Accepted |
| 0006 | Untrusted generated code runs only in a sandbox | Accepted |
| 0007 | Composite scoring: not-applicable graders and the content gate | Accepted |

## Experiment index
| ID | Component | Title | Status |
|---|---|---|---|
| E01 | A1 | Benchmark validity: graders, determinism, coverage | planned |
| E02 | A1 | Visual metric calibration vs human ranking | planned |
| E03 | A1 | One-shot baseline across free models | planned |
| E04 | A2 | Repair iterations vs quality vs calls | planned |
| E05 | A2 | Screenshot vs text-only feedback | planned |
| E06 | A2 | Fixed workflow vs agent-chosen tools | planned |
| E07 | A2 | Accessibility checklist in the generation prompt | planned |
| E08 | W1 | Leaderboard (+ E08.n reruns) | planned |
| E09 | A4 | Streaming partial output without layout shift | planned |
| E10 | A4 | Review views vs planted-bug detection | planned |
| E11 | A3 | Chunking strategies | planned |
| E12 | A3 | Hybrid vs vector-only retrieval on exact names | planned |
| E13 | A3 | Retrieval effect on token/component adherence | planned |
| E14 | A5 | Server vs user-perceived latency | planned |
| E15 | A5 | Production failures not covered by evals | planned |
| E16 | A6 | Free model + repair loop vs frontier one-shot | planned |
| E17 | A6 | Cascade routing vs single model | planned |
| E18 | A6 | Cache impact in iteration loops | planned |
| E19 | A7 | CI gate true/false positive rates | planned |
| E20 | A7 | Crash test for durable runs | planned |
| E21 | A8 | Instructions hidden in screenshots | planned |
| E22 | A8 | Poisoned design-system docs | planned |
| E23 | A8 | Sandbox/CSP escape attempts | planned |
| E24 | B1 | Tool description design vs agent success | planned |
| E25 | B2 | MCP App constraints and budgets | planned |
