# @fixpoint/render-harness

The FixpointBench render harness (A1-M2). It takes a TSX string written by a model, mounts it with the design system in a pinned Chromium with no network access, and returns a screenshot, the DOM, console output, page errors, blocked requests and timings. The graders (M3) consume this output.

```ts
import { render } from "@fixpoint/render-harness";

const r = await render({
  tsx,                              // module that default-exports a React component
  viewport: { w: 1280, h: 800 },    // default
  colorScheme: "light",             // "dark" adds class="dark" to <html>
  probes: { axe: { tags: ["wcag2a", "wcag2aa"] }, content: true }, // optional probe step
});
r.status;          // "ok" | "build-error" | "timeout" | "crash" | "harness-error"
r.mounted;         // the candidate's tree committed
r.screenshot;      // PNG Buffer (viewport-sized, deviceScaleFactor 1)
r.dom;             // serialized DOM after rendering
r.probes;          // { axe?, content? } when requested and the render was ok
r.console; r.pageErrors; r.blockedRequests; r.buildErrors; r.timings; r.env;
```

`render()` runs in Docker by default. `{ mode: "local" }` runs the same pipeline in this process with the host's Chromium. Local mode has **no container isolation** and is only for development and tests. Benchmark results must come from Docker.

## Commands

| Command | What it does |
|---|---|
| `pnpm harness:image` | Builds `fixpoint/render-harness:<version>` from the repo root |
| `pnpm harness:render <file.tsx> [--out shot.png] [--dark] [--viewport WxH] [--local] [--json]` | Renders one file |
| `pnpm harness:acceptance [--local] [--runs 5]` | M2 acceptance check; writes `acceptance/report.<mode>.json` and reference screenshots |
| `pnpm --filter @fixpoint/render-harness test` | Unit tests plus local-mode render tests. `FIXPOINT_DOCKER_TESTS=1` also runs them in Docker |

The Docker CLI is `$FIXPOINT_DOCKER`, or `docker` if that is unset. The image is `$FIXPOINT_RENDER_IMAGE`, or `fixpoint/render-harness:<version>` if that is unset. Local mode needs Chromium installed once: `pnpm --filter @fixpoint/render-harness exec playwright install chromium-headless-shell`.

## Pipeline

1. **Bundle** (Vite 8 + `@vitejs/plugin-react` + `@tailwindcss/vite`, in memory). The candidate is written to a temp work dir, next to a copy of `page/main.tsx`. Tailwind scans the candidate and the vendored DS sources, and generates CSS on top of the adapter's `globals.css`. Bundling never runs candidate code.
2. **Render** (Playwright 1.65.2, a fresh headless Chromium per render). The bundle is served from memory at `http://fixpoint.harness/` through Playwright routing. `main.tsx` mounts `<Provider><Candidate/></Provider>` with `flushSync`, so the first render finishes, or fails, before the `load` event. The page's fake timers then advance `observeMs` (3 s) of virtual time, and the harness takes a viewport screenshot.
3. **Probe step** (optional, `job.probes`): after the screenshot and DOM capture, in the same page, before the browser closes. `axe` runs axe-core 4.14.1 (`@axe-core/playwright`) with the given rule tags, and `content` counts visible text and visible interactive elements (the composite's content gate). Probes have their own 15 s budget (`PROBE_TIMEOUT_MS`), so a slow probe reports `ok: false` instead of turning a good render into a timeout. Probe results are dropped when the render did not finish `ok`.
4. **Result**: one JSON line on stdout (in Docker), or a returned object (locally).

## What a candidate may import

- Design-system aliases: `@/components/ui/<name>` (the catalog's `importPath`), `@/lib/utils` (`cn`), `@/hooks/<name>`.
- These packages and their subpaths: `react`, `react-dom`, `lucide-react`, and every third-party package the vendored components use (`radix-ui`, `class-variance-authority`, `clsx`, `tailwind-merge`, `cmdk`, `vaul`, `sonner`, `recharts`, `react-day-picker`, `embla-carousel-react`, `input-otp`, `react-resizable-panels`, `react-hook-form`, `@hookform/resolvers`, `zod`, `next-themes`, `date-fns`, `@base-ui/react`, `@shadcn/react`). The list is `CANDIDATE_PACKAGES` in `src/profile.ts`. A test fails if a vendored component imports anything outside it.
- Anything else fails the build with `"<x>" is not available in the render harness`. That includes relative and absolute paths, Node built-ins, `?raw`/`?url` imports and any use of `import.meta`.

The module must default-export a React component.

## Sandbox (ADR 0006)

| Layer | Mechanism | Proven by |
|---|---|---|
| Container | `docker run --network none --read-only --tmpfs /tmp:size=256m --memory 1g --memory-swap 1g --pids-limit 512 --cap-drop ALL --security-opt no-new-privileges --user pwuser` (`src/docker.ts`) | acceptance probes: Node `fetch` fails with `EAI_AGAIN`; `/app` and `/opt` are `EROFS`; uid 1001; `memory.max` = 1 GiB |
| Page CSP | `default-src 'none'; script-src 'self'; connect-src 'none'; img-src 'self' data: blob:; …` (`PAGE_CSP`) | `fetch()`, `sendBeacon`, and an external `<img>` are logged as `blockedBy: "csp"` |
| Router | Every request outside the harness origin is aborted and logged. WebSockets are closed. Chromium also runs with `--host-resolver-rules=MAP * ~NOTFOUND` | top-level navigation is logged as `blockedBy: "route"` |
| Timeout | The browser phase (where candidate code runs) has a 10 s wall-clock budget. Bundling is capped at 30 s, and the probe step at 15 s. The host kills the container at the sum of these budgets + 20 s. An in-container backstop exits at that sum + 15 s | infinite loops in render and in an effect → `status: "timeout"` in about 11 s |
| Memory | The cgroup limit (1 GB) | a memory bomb → `status: "crash"` (the page crashes) and the result still comes back |
| Bundler | Candidate import allowlist (above) | `import x from "/etc/passwd?raw"` → `build-error` |

## Determinism

- The image is pinned by digest (`mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3…`), with Chromium 159.0.8154.6 (r1255). Every result records `env.browser`, `env.playwright`, `env.node` and `env.image`.
- **Fonts**: the image bundles a fixed set copied out of the pinned base image: Liberation Sans/Serif/Mono, Noto Color Emoji, and WenQuanYi Zen Hei for CJK. `FONTCONFIG_FILE` points to `docker/fonts.conf`, which lists only these fonts. Generic families and Arial, Helvetica, Times New Roman and Courier New map to Liberation, and any family that isn't installed falls back to Liberation Sans. Antialiasing and hinting are fixed.
- **Viewport and environment**: fixed viewport, `deviceScaleFactor: 1`, locale `en-US`, timezone UTC, `reducedMotion: "reduce"`.
- **Clock and randomness**: `Date` is frozen at `2026-01-15T10:30:00Z`, and timers are fake, advanced by exactly `observeMs`. `Math.random` and `crypto.randomUUID` are seeded.
- **Motion and caret**: animations and transitions have 0 s duration, the caret is hidden, and the screenshot uses `animations: "disabled"`.
- **Acceptance**: each reference fixture is rendered 5× in Docker and must give a pixel diff of 0 (`comparePngs`, exact RGBA).

## Fixtures

`fixtures/reference/` holds three screens (a login form, an orders dashboard, and dark-mode settings) used for the determinism check. `fixtures/adversarial/` holds network exfiltration, navigation, infinite loops (in render and in an effect), a forbidden import, a render-time throw and a memory bomb.

## Limitations

- **Local mode** (`mode: "local"`) gives no isolation and uses host fonts, so it is not byte-identical to Docker. Never use it for results.
- **Viewport-only screenshot**: content below the fold is not captured. The DOM is complete.
- **Text coverage**: the font set covers Latin, Greek, Cyrillic, CJK and emoji. Other scripts (e.g. Arabic, Devanagari) render as fallback boxes.
- **Network errors in the console**: a blocked request also produces a Chromium `console.error` ("…violates the following Content Security Policy directive…"). The render grader (`@fixpoint/graders`) ignores console errors that match a `blockedRequests` entry and reports the attempts separately.
- **Production React**: the page is bundled in production mode, so React development warnings (missing `key`, etc.) do not appear in `console`.
- **Design-system wiring**: how DS imports resolve is hardcoded per design system in `src/profile.ts`, because the adapter contract has no field for module resolution. See ROADMAP concerns.

## Licenses

The code is MIT. The Docker image contains fonts under their own licenses, copied unmodified from the Ubuntu packages in the pinned base image (see `/usr/share/doc/<package>/copyright` in the image):

| Package | Fonts | License |
|---|---|---|
| `fonts-liberation` | Liberation Sans/Serif/Mono | SIL OFL 1.1 (the package also lists GPL-2+) |
| `fonts-noto-color-emoji` | Noto Color Emoji | SIL OFL 1.1 (fonts); Apache-2.0 (tooling) |
| `fonts-wqy-zenhei` | WenQuanYi Zen Hei | GPL-2 with font embedding exception |

The image is built locally and not published.
