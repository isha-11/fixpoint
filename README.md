# Fixpoint

![Three AI-built pages at phone width. The middle one runs off the right edge and cuts off the account menu.](evals/reported/opus-skill/mobile-375px.png)

A strong AI model built these three pages, and an automated check found no accessibility violations in any of them. On a phone, the middle one runs off the screen and cuts off the account menu.

I built Fixpoint to find out how much automated checks can do for UI that AI writes. It renders a React page, scores it, and sends the problems back to the model for another try.

## What it does

- **Builds a page from a prompt or a screenshot,** then repairs it over several rounds and keeps the best attempt.
- **Grades any React page.** It checks that the page compiles, renders, is accessible, uses the design system and looks like the target.
- **Runs untrusted code safely.** Each page opens in Docker with no network, a read-only disk and 1 GB of memory.
- **Tests your own model.** FixpointBench has [120 screens](evals/datasets), 100 synthetic and 20 from real open-source apps, with 80 held back for a final test.
- **Shows your runs** in a small web viewer.

## How it works

- **Same picture every time:** Playwright renders with a frozen clock and fixed fonts, so the same page always gives the same picture ([`render-harness`](packages/render-harness)).
- **Score:** 35% match to the target screenshot (SSIM, allowing small shifts), 25% axe-core accessibility rules up to WCAG 2.2 AA, 20% design tokens, 20% shadcn/ui components. An empty page scores zero ([`graders`](packages/graders)).
- **Repair:** the failures go back to the model as text, with a screenshot of its page ([`workflow`](packages/workflow)).
- **Fair comparison:** with and without feedback, the model starts from the same first draft and gets the same number of attempts ([`bench`](scripts/bench)).

## Stack

- **Pages under test:** React 19, Tailwind CSS 4, shadcn/ui
- **Checks:** Playwright, axe-core, ssim.js, Docker
- **Models:** Vercel AI SDK with Gemini, or any OpenAI-compatible API
- **Tooling:** TypeScript, pnpm workspaces, Vitest, Biome

## Results

I gave `gemini-3.5-flash-lite` 8 screens. "Clean" means the page compiles, renders and has no serious or critical accessibility errors.

| | Clean screens |
|---|---|
| First draft | 3 of 8 |
| Best of 3 attempts, no feedback | 3 of 8 |
| Best of 3 attempts, with feedback | 6 of 8 |

Claude Opus 5.6, with a [one-page UI skill](evals/reported/opus-skill/ui-skill.md), built the three pages above cleanly with no feedback. The scores and pages are in [`evals/reported`](evals/reported).

This is a finished experiment. The table is one run, and Fixpoint doesn't test phone layouts or clicks. Two earlier claims, about score gains and beating an autonomous agent, are withdrawn. [DECISIONS.md](DECISIONS.md) covers those and the other limits.

## Run it

You need Node 22 or newer, pnpm 12 and Docker.

```bash
pnpm install
pnpm --filter @fixpoint/render-harness exec playwright install chromium-headless-shell
pnpm build
pnpm harness:image     # build the Docker sandbox once
```

Score a page, no API key needed:

```bash
pnpm bench:grade --case real-0001 --file evals/reported/opus-skill/real-0001.tsx
```

Build and repair a page, or repeat the 8-screen comparison. Both need a Gemini key in `.env.local` (copy `.env.example`):

```bash
pnpm workflow:run --model gemini:gemini-3.5-flash-lite --description "Login card" --out ./out
pnpm bench:run --model gemini:gemini-3.5-flash-lite --smoke --paired --delay-ms 4000
```

`--local` skips Docker, so generated code runs without the sandbox and its scores don't count. To look through your own runs, use `pnpm web:sync`, then `pnpm web:dev`.

## Licence

[MIT](LICENSE). The app screenshots and shadcn/ui components come from other projects, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
