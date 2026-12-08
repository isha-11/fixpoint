# @fixpoint/graders

FixpointBench's six graders (A1-M3), the gated composite and the `GradeReport` schema. Contracts: `docs/design/A1.md` §4; composite rules: ADR 0007.

```ts
import { createGrader, grade } from "@fixpoint/graders";

const grader = await createGrader();            // shadcn/ui adapter, Docker rendering
const { report, screenshot } = await grade(grader, {
  caseId: "syn-0001",
  datasetVersion: "v0.1.0",
  tsx,                                          // candidate module
  viewport: { w: 1280, h: 800 },
  colorScheme: "light",
  referencePng,                                 // omit → visual not applicable
  screenshotPath: "evals/tmp/grades/syn-0001.png",
});
```

`grade()` type-checks the candidate and renders it in parallel. It throws `HarnessError` when the render harness itself fails, because that is not the candidate's fault. `createGrader({ render: { mode: "local" } })` renders without the container and is only for tests.

## Graders (v1)

| Grader | How | Pass | Score |
|---|---|---|---|
| compile | Imports are checked against the render harness's allowlist first: DS aliases, allowed packages, no triple-slash directives. Then TypeScript 7 `tsc --noEmit` runs in strict mode against the vendored DS sources (see `compileEnvFor`) | zero errors | 1 / 0 |
| render | Uses the harness result: status `ok`, mounted, no page error, and no `console.error` within the 3 s render window. Console errors that only report a request the sandbox blocked (CSP refusal or `ERR_BLOCKED_BY_CLIENT` naming a `blockedRequests` URL) are ignored; `details.networkAttempts` lists the attempts, which are not scored | as stated | 1 / 0 |
| a11y | axe-core 4.14.1 runs in the rendered page (harness probe step) with tags `wcag2a, wcag2aa, wcag21aa, wcag22aa` | no critical or serious violation | `max(0, (10 − Σw)/10)`, **one w per violated rule**: critical 4, serious 3, moderate 2, minor 1; a rule with no impact counts as minor |
| visual | SSIM via ssim.js 5.0.1: gaussian window 11, Wang downsampling, MATLAB grayscale (`SSIM_OPTIONS`). Compares against the reference or input screenshot; a candidate of a different size is padded or cropped onto a white canvas of the reference size. M5 (E02) chooses the final metric | ≥ 0.85 | mean SSIM; no reference → not applicable; no candidate screenshot → 0 |
| tokens | ts-morph parse (no type checking). Class strings come from `className`/`class` and `cn`/`clsx`/`cx`/`classNames`/`cva`/`twMerge`/`twJoin` arguments, plus literal `style` values. `classifyClass`/`classifyStyle` map each to `{kind, raw}` and the adapter's `isTokenValue` judges it | ≥ 0.9 | tokenized / (tokenized + hardcoded); 0 ÷ 0 → not applicable |
| components | JSX elements imported from a catalog `importPath` count as DS, including aliases and namespaces (`<UI.Button>`). Intrinsic tags matched against `rawEquivalents()` count as raw (most specific key wins) | ≥ 0.9 | dsUsed / (dsUsed + raw); 0 ÷ 0 → not applicable |

A not-applicable grader reports `pass: true` (nothing to violate) and `score: null`.

**What the tokens grader counts.** It counts colors (`bg-`, `text-`, `border-*`, `ring-`, `fill-`, `from-`, `shadow-<color>`, …), spacing and sizing on the spacing scale (`p-`, `m-`, `gap-`, `inset-`, `w-`, `h-`, `size-`, `translate-`, …), radius (`rounded-*`), font (`font-`, `text-<size>`, `leading-`, `tracking-`), shadows (`shadow-<size>`), arbitrary values (`[13px]`, `[#fff]`) and arbitrary properties (`[color:red]`). It does not count layout, display or alignment utilities, border/ring/outline widths, container sizes (`max-w-md`), `opacity-*` or background images. Style values: colors, shadows and font families always count; other properties count only when the value uses `var(--…)` or a px/rem/em length. A React number means pixels (`padding: 12` → hardcoded), except `0`. Only `var(--token)` passes.

**Composite** (`composite.ts`):
1. compile fails → 0, `gatedBy: "compile"`; otherwise render fails → 0, `gatedBy: "render"`.
2. Content gate: no visible text and no visible interactive element → 0, `gatedBy: "content"`. The harness's content probe measures this in the page. If the probe fails, the gate stays open.
3. Otherwise the weights are visual .35, a11y .25, tokens .20, components .20. A not-applicable grader's weight is dropped and the rest renormalized. `report.weights` holds the effective weights.

The composite is rounded to 4 decimals.

**`graderVersion`** = `GRADERS_VERSION + "+harness." + HARNESS_VERSION`, e.g. `1.0.0+harness.0.2.0`. Changing any weight, threshold, rule or tag in `src/config.ts`, or the harness, changes what is measured.

## Fixtures and validation

Fixtures live in `evals/fixtures/` (see its README). `pnpm bench:validate` grades every fixture in Docker and checks it against its expectation file. `pnpm bench:grade --case <id> --file <x.tsx>` grades one candidate against one dataset case.

## Limitations

- **SSIM is close to blind on light, sparse pages.** In the fixtures, an empty page scores 0.941 against an h1/p hero. One unstyled div of filler text scores 0.929 against the hero and 0.942 against a login card. When tokens and components are also not applicable, that filler reaches composite 0.96–0.97, above the 0.95 reference bar (`composite/limits/`). Against a dense reference it scores 0.61 (composite 0.77). M5 (E02) chooses the metric; see ROADMAP.
- **The components grader counts only 1:1 equivalents.** A `div` styled as a Card is not penalized (A1 §10).
- **The tokens grader is static.** It sees literal strings only. Classes built from variables or computed style values are not counted, so a candidate could hide hardcoded values from it.
- **The compile environment is per design system.** `compileEnvFor` hardcodes shadcn's alias layout, for the same reason the harness profile does (ROADMAP decision row).
- **Type checking runs on the host**, not in the container. `tsc` never executes candidate code, and imports are restricted to the harness allowlist before it runs. It does read the vendored DS sources and the type packages the harness allows.
