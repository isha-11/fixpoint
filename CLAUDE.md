# Fixpoint — Engineering Brief

Read this first in every session. Design docs: `docs/design/`. Decisions: `docs/adr/`. Progress: `ROADMAP.md`.

## 1. Product
- **Agent:** a design-system-aware UI generator. Input: screenshot and/or description. Output: React/TSX using shadcn/ui. Loop: generate → render → grade → repair.
- **FixpointBench:** a public, versioned benchmark and leaderboard measuring how well models produce correct, accessible, design-system-compliant UI.
- **Principle:** every claim in the README, reports and site traces to a committed results file.

## 2. System map
| ID | Component | Depends on | Owns |
|---|---|---|---|
| A1 | Benchmark: dataset + graders | — | packages/ds-adapter, packages/render-harness, packages/graders, evals/datasets, evals/fixtures |
| A2 | Agent loop, providers, runner | A1 | packages/providers, packages/runner, packages/agent, prompts/, config/models.json |
| W1 | Site: leaderboard + project hub | A1, A2 | apps/site |
| A4 | Agent UX: streaming, timeline, diff, approvals, HITL patterns | A2 | apps/web, packages/ui |
| A3 | Retrieval over the design system | A2 | packages/retrieval |
| A5 | Browser-to-model observability + feedback loop | A2, A4 | packages/telemetry, infra/observability |
| A6 | Routing, caching, quotas | A2, A5 | packages/router |
| A7 | CI eval gate (separate repo) + durable jobs | A1, A2 | packages/jobs, `fixpointbench-action` |
| A8 | Sandbox + injection suite | A2, A3 | packages/security, evals/attacks |
| B1 | MCP server | A2 | packages/mcp-server |
| B2 | MCP App | B1 | apps/mcp-app |

```
screenshot/description ─▶ A2 agent ──▶ A1 render-harness ──▶ A1 graders ─┐
        ▲      │  ▲ A3 retrieval        (sandboxed, A8)                  │
        │      │  └── A6 router/cache                                    ▼
 A4 web UI ◀───┘      A5 traces (browser→server→model)        evals/results ─▶ W1 leaderboard
        │                                                      │
 B1 MCP server ─▶ B2 MCP App                       A7 CI gate ─┘
```

## 3. Repo layout
```
apps/web · apps/site · apps/mcp-app
packages/*              see system map
prompts/                versioned prompts (name.vN.md)
config/models.json      model registry (limits, capabilities, verifiedAt)
evals/datasets/vX.Y.Z/  cases + manifest (sha256 per file)
evals/fixtures/         grader known-good / known-bad fixtures
evals/results/<runId>/  JSONL results (never hand-edited)
evals/reports/          generated markdown + charts
experiments/            EXX-slug.md + assets/
docs/design/            design docs (one per component)
docs/adr/               architecture decision records
.claude/commands/       refine-design, log-experiment, milestone-review
```

## 4. Stack & conventions
- Node 22 LTS, pnpm workspaces, Turborepo, TypeScript `strict`, ESM, Biome.
- Tests: Vitest (unit), Playwright (integration/e2e). Every package has tests; graders have fixture tests.
- Web: Next.js App Router. LLM: Vercel AI SDK (current major).
- **Verify current versions and APIs in official docs before implementing. SDKs change monthly.**
- Conventional Commits. Tag milestone completion `A1-M3-done`.
- `.env.local` gitignored; keep `.env.example` complete; never log secrets.
- **Every result record includes:** provider, model id, model version (if exposed), promptVersion (file hash), dataset version, grader version, git sha, run index, timestamp.

| Layer | Choice | ADR |
|---|---|---|
| LLM SDK | Vercel AI SDK | 0005 |
| Models | free tiers + local; paid reference in experiments only | 0002 |
| Eval store / UI | local JSONL; Braintrust vs Langfuse pending | pending |
| CI evals / red team | custom noise-aware gate + promptfoo | A7 doc |
| Tracing | OpenTelemetry → Langfuse | A5 doc |
| Frontend monitoring | Sentry | A5 doc |
| UI testing | Playwright, axe-core, Storybook | A1 doc |
| Retrieval | Postgres + pgvector + full-text (hybrid) | A3 doc |
| Durable jobs | Inngest vs Trigger.dev pending | pending |
| Sandbox | Docker (A1) → E2B (A8) | A8 doc |
| MCP | MCP TS SDK, Inspector, MCP Apps SDK | B1/B2 docs |
| CI / deploy | GitHub Actions, Vercel | — |
| Dev workflow | Claude Code (development only, never in the product) | — |

## 5. Model policy (ADR 0002)
- Product, demo and benchmark run on **free tiers and local models only** (e.g. Gemini API free tier, Groq, Cerebras, OpenRouter `:free`, Mistral, Ollama).
- **Paid reference:** one frontier model, experiments only, behind `PAID_REFERENCE=1`, with `PAID_REFERENCE_BUDGET_USD` (default 10) enforced by the runner.
- Free tiers have daily caps, expiring model IDs, and some may train on prompts. Never send personal data; the demo discloses this.
- Vision capability for screenshot input/repair is recorded in `config/models.json` with `verifiedAt`.
- **Experiments pin models: no fallback, no "latest" aliases.** Fallback chains are for app mode only.

## 6. Security baseline
- Generated code is untrusted. Render only in the sandbox: no network, read-only FS, timeout, memory cap. Previews use CSP `connect-src 'none'` and sandboxed iframes.
- Injection tests cover screenshots, descriptions, retrieved docs and tool output (A8).
- Public demo: server-side keys, per-IP/user limits, a daily cap, optional bring-your-own-key, a recorded-video fallback.
- Traces: no raw uploads without consent; images hashed; emails and keys redacted.

## 7. Evaluation methodology (ADR 0003)
- Always report a baseline. Heldout data is never used for tuning; it runs once per design doc, at the end.
- N ≥ 3 runs; report mean ± std. A difference smaller than the noise counts as "no difference".
- Deterministic graders first. Any LLM judge is calibrated against human labels, with agreement reported.
- No claim without a test set. Every report states its limitations.

## 8. UI quality bar
WCAG 2.2 AA (axe: zero serious/critical), full keyboard path, visible focus, `prefers-reduced-motion`, CLS < 0.1, Lighthouse ≥ 90 (perf, a11y, best practices) on key pages, responsive 360–1440px.

## 9. Experiments
`experiments/EXX-slug.md`: Hypothesis · Setup (models + versions, dataset/grader/prompt versions, runs, date) · Metric · Result (table + chart) · Limitations · Next · Results files. Charts are generated by script into `experiments/assets/`; UI recordings use Playwright. Every number is recomputed from raw JSONL.

## 10. Working rules
- One milestone per session: "Read CLAUDE.md, ROADMAP.md and docs/design/<ID>.md; execute <M#>; meet its acceptance criteria; update ROADMAP.md; commit."
- Stay inside the component's "Owns" folders. Contract changes get an ADR or a ROADMAP decision entry.
- If a default seems wrong, proceed with it and record the concern, unless correctness is at risk.
- Never fabricate numbers, links or API behavior. Check the docs or run it.
- Ship working increments, never at the cost of correctness.

## 11. Licensing
Code MIT. Dataset CC BY 4.0, with each case recording its own source license. shadcn/ui license documented in the README. CONTRIBUTING.md + issue templates ("add a model", "add a case").

## 12. Names
Project **Fixpoint** (the agent iterates until its output reaches a fixed point that passes every grader). Benchmark **FixpointBench**. npm scope **@fixpoint**. Design system **shadcn/ui** (Carbon planned for dataset v0.2).
