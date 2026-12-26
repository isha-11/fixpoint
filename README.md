# Fixpoint

Fixpoint checks UI code written by AI. It renders a React page in a sandbox, then scores whether it compiles, passes automated accessibility rules, sticks to a design system (shadcn/ui), and looks like the target screenshot. It can also send the problems back to the model and ask for a repair.

This is a finished experiment, shared as it is. It is not a maintained product.

## What I found

**Feedback helped one small model.** I gave `gemini-3.5-flash-lite` 8 screens. From the same first drafts, it either got Fixpoint's feedback or simply tried again, with the same number of attempts. "Clean" means the page compiles, renders and has no serious or critical accessibility errors.

| | Clean screens |
|---|---|
| First draft | 3 of 8 |
| Best of 3 attempts, no feedback | 3 of 8 |
| Best of 3 attempts, with Fixpoint's feedback | 6 of 8 |

That is one model, 8 screens and one run. The repair route also used more tokens (about 247,000 against 168,000).

**A strong model didn't need it.** Claude Opus 5.6, given a [one-page UI skill](./evals/reported/opus-skill/ui-skill.md), built three of those screens with no accessibility violations and without any Fixpoint feedback. The small model never got two of the three clean, even with repair. It didn't get the skill, so this doesn't show whether the skill or the model made the difference. These three were scored outside Docker.

**Passing the checks didn't mean the page was finished.** On those same Opus screens, Fixpoint missed that:

- one page scrolls sideways on a phone and cuts off the account menu ([screenshot](./evals/reported/opus-skill/mobile-375px.png), middle)
- buttons such as Star and Fork do nothing

The saved numbers and pages are in [`evals/reported`](./evals/reported).

## FixpointBench

FixpointBench is the test set and scorer behind these results. You can use it to test your own model or a page you've made.

- **120 screens** in [`evals/datasets`](./evals/datasets): 100 synthetic and 20 from real open-source apps. 40 are for development and 80 are held back for a final test.
- **The checks and scoring** in [`packages/graders`](./packages/graders).
- **The commands** in [`scripts/bench`](./scripts/bench): `pnpm bench:grade` scores one page, and `pnpm bench:run` runs a model on the screens.

**The full benchmark was never run.** Only the 8-screen comparison above ran in its final form, so there are no full results and no model rankings.

## Run it

You need Node 22 or newer, pnpm 12, and Docker for sandboxed rendering.

```bash
pnpm install
pnpm --filter @fixpoint/render-harness exec playwright install chromium-headless-shell
pnpm build
pnpm test
```

Score a page (no API key needed):

```bash
pnpm harness:image                                                     # build the Docker sandbox once
pnpm bench:grade --case real-0001 --file evals/reported/opus-skill/real-0001.tsx
```

Generate and repair a page. Copy `.env.example` to `.env.local` and add a Gemini key first:

```bash
pnpm workflow:run --model gemini:gemini-3.5-flash-lite --description "Login card" --out ./out
```

Repeat the 8-screen comparison:

```bash
pnpm bench:run --model gemini:gemini-3.5-flash-lite --smoke --paired --delay-ms 4000
```

`--local` skips Docker. It runs generated code in your own browser install without the sandbox, and its scores don't count as benchmark results.

## What's inside

| Folder | Contents |
|---|---|
| `packages/render-harness` | Builds a page and renders it in the Docker sandbox |
| `packages/graders` | The checks and the combined score |
| `packages/workflow` | The generate, check and repair loop |
| `packages/providers` | Model providers and budget limits |
| `packages/ds-adapter` | shadcn/ui components and design tokens |
| `scripts/bench` | Command-line tools for scoring and comparisons |
| `apps/web` | A viewer for your own runs (`pnpm web:sync`, then `pnpm web:dev`). It is empty until you have some |
| `evals/datasets` | 120 test screens: 100 synthetic and 20 from real open-source apps |

## Known limits

- It doesn't test phone layouts, clicks, or loading and error states.
- Automated accessibility rules catch only some accessibility problems.
- The visual score hasn't been checked against human judgement. Blocks that move more than about 32px score like a wrong layout.
- The token check rewards using design-system colours even when they are the wrong colours.
- The 80 held-back test screens have not been used for any result here.
- I haven't compared it with other tools.

Earlier versions of this README claimed that the repair loop added 0.20 to 0.29 to scores and that it beat an autonomous agent. Both claims are withdrawn: the scoring was flawed and the runs were too small. [DECISIONS.md](./DECISIONS.md) has the details and the design notes.

## Licence

[MIT](./LICENSE). The app screenshots and shadcn/ui components come from other projects, listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
