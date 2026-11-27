# Roadmap

## Phases
| Phase | Component | Design doc | Status |
|---|---|---|---|
| 1 | A1 Benchmark: dataset + graders | docs/design/A1.md | not started |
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

## Decided
- Names: Fixpoint / FixpointBench / @fixpoint · Design system: shadcn/ui, with Carbon added in dataset v0.2

## Decisions (pending → ADR when made)
| Item | Options | Decide by |
|---|---|---|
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
