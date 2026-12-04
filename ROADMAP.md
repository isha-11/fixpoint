# Roadmap

## Phases
| Phase | Component | Design doc | Status |
|---|---|---|---|
| 1 | A1 Benchmark: dataset + graders | docs/design/A1.md | in progress (M1 done) |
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

## Decided
- Names: Fixpoint / FixpointBench / @fixpoint · Design system: shadcn/ui, with Carbon added in dataset v0.2
- A1-M1 (2026-12-03), contract interpretations. The `DesignSystemAdapter` signatures are unchanged; these fix the meaning of its fields:
  - shadcn/ui is vendored as a committed snapshot of the live registry (new-york-v4 style, neutral theme). Adapter `version` = `<shadcn CLI>+<style>.<theme>.<content hash>`. Running `ds:sync` again changes what graders measure, so it requires a `graderVersion` bump.
  - `rawEquivalents()` keys are `tag` or `tag[attr=value]` (e.g. `input[type=checkbox]` → `Checkbox`); the most specific key wins. Only 1:1 replacements are listed.
  - `isTokenValue()` takes the utility-class value after the prefix (`primary`, `4`, `[13px]`) or a CSS value from `style`. Only shadcn semantic colors count as color tokens; Tailwind palette colors (`red-500`, `white`) count as hardcoded. Spacing steps are any multiple of 0.25 (checked against the Tailwind 4.3.5 compiler).
  - DTCG export layout: `color.light|dark.*`, `radius.*` (computed from `--radius` × shadcn's multipliers), `spacing.unit`, `font.*`, `shadow.*`. Tailwind `tracking-*` is omitted because it is defined in `em`, which DTCG dimensions cannot express.
  - There is no official JSON Schema for DTCG 2025.10, so "validates against the spec structure" means passing `validateDtcg`. That validator encodes the format and color modules and rejects `$extends` as unsupported.

## Concerns recorded (proceeded with defaults)
- **Node version.** CLAUDE.md says Node 22 LTS, but the dev machine runs Node 26.13.0. `engines` is set to `>=22`. Pin a CI version in `.nvmrc` when CI lands (A7).
- **TypeScript 7.** `typescript@7.0.2` (native compiler) is the current `latest` and is used for build and typecheck. ts-morph 28 bundles its own TS 5.x compiler API, which only parses here. Confirm the M3 compile grader's `tsc` version deliberately.
- **pnpm 12 supply-chain policy.**
  - pnpm 12 blocks dependency build scripts by default; `allowBuilds` in `pnpm-workspace.yaml` allows esbuild only.
  - pnpm also added `minimumReleaseAgeExclude` for Biome 2.6.10, which is newer than its release-age window. Drop that exclusion once Biome 2.6.10 is past the window.
  - Corepack is not bundled with Node 25+, so pnpm was installed with `npm i -g pnpm@12.26.0`.
- **Biome scope.** Biome 2.6 also formats Markdown. `*.md` is excluded so docs stay as authored.
- **Catalog docs.** `ComponentSpec.docs` and `examples` are empty. The registry index has per-component docs links, so fill them before A3 retrieval.
- **Adapter interface leans towards Tailwind.** `isTokenValue`'s `raw` is a utility-class value (`primary` from `bg-primary`). Carbon styles through component props, SCSS and `--cds-*` variables, so the interface is untested as generic until a second adapter exists. Expect a contract change (ADR) in dataset v0.2.

## Decisions (pending → ADR when made)
| Item | Options | Decide by |
|---|---|---|
| Eval store | Braintrust vs Langfuse | after A2 |
| Durable jobs | Inngest vs Trigger.dev | before A7 |
| Baseline DS context (A1-M6) | what the one-shot prompt tells the model about the design system: (a) "use shadcn/ui" only · (b) + component names and import paths · (c) + full catalog with props. Identical for every model; stated in E03; A3 later measures the effect of adding more | before A1-M6 |

## ADR index
| # | Title | Status |
|---|---|---|
| 0001 | Record architecture decisions | Accepted |
| 0002 | Free and local models only; paid reference for experiments | Accepted |
| 0003 | Deterministic graders first; calibrated judges only | Accepted |
| 0004 | Fixed workflow before an autonomous agent | Accepted |
| 0005 | Monorepo with pnpm + Turborepo; Vercel AI SDK | Accepted |
| 0006 | Untrusted generated code runs only in a sandbox | Accepted |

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
