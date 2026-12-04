# @fixpoint/ds-adapter

The design-system adapter for FixpointBench (A1). It holds the `DesignSystemAdapter` interface (contract in `docs/design/A1.md` §4) and its shadcn/ui implementation.

```ts
import { createShadcnAdapter, validateDtcg } from "@fixpoint/ds-adapter";

const ds = createShadcnAdapter();
await ds.tokens();      // DTCG 2025.10 token file
await ds.components();  // ComponentSpec[] (331 components from 61 modules)
ds.rawEquivalents();    // { button: "Button", "input[type=checkbox]": "Checkbox", … }
ds.isTokenValue({ kind: "color", raw: "primary" }); // true
ds.harness.cssEntry;    // absolute path to generated/globals.css
```

`pnpm ds:inspect` prints component and token counts and validates the DTCG export. `--json` gives the same output as JSON, and `--out file.tokens.json` writes the token file.

## Where the data comes from

| Path | What | How it is produced |
|---|---|---|
| `vendor/shadcn/registry/**` | component sources (new-york-v4 style) | `pnpm ds:sync` (network) |
| `vendor/shadcn/theme.json` | theme vars (neutral), style CSS, Tailwind default scales, shadcn radius formula | `pnpm ds:sync` |
| `vendor/shadcn/snapshot.json` | provenance: source URL, fetch time, tool versions, MIT license, sha256 per file | `pnpm ds:sync` |
| `vendor/shadcn/LICENSE.md` | shadcn/ui's MIT license text, copied verbatim (hash in `snapshot.json`) | `pnpm ds:sync` |
| `generated/shadcn-catalog.json` | component catalog extracted with ts-morph | `pnpm --filter @fixpoint/ds-adapter generate` |
| `generated/shadcn.tokens.json` | DTCG 2025.10 export (validated before it is written) | same |
| `generated/globals.css` | Tailwind v4 stylesheet for the render harness | same |

The shadcn registry is live and unversioned, so the snapshot is committed. Builds and benchmark runs read only the snapshot, never the network.

The adapter version is `<shadcn CLI>+<style>.<theme>.<sha256 prefix of the vendored file hashes>`. Running `ds:sync` again changes the version and changes what graders measure, so treat it as a `graderVersion` bump.

Tests fail if a vendored file no longer matches its hash, or if `generated/` drifts from the snapshot.

## Semantics worth knowing

- **Catalog props** are extracted from the source text, not by the type checker. Each component lists its own props: type-literal members, `cva` variants with their defaults, and `Pick<>` keys. It also gets one `...props` entry that names the type forwarded to the element or primitive.
- **DTCG layout**:
  - `color.light.*` / `color.dark.*`
  - `radius.*`, computed from `--radius` × shadcn's multipliers
  - `spacing.unit`
  - `font.{family,size,line-height,weight,leading}`
  - `shadow.*`

  Letter-spacing (`tracking-*`) is left out because Tailwind defines it in `em`, and DTCG dimensions only allow `px` and `rem`.
- **`isTokenValue`**: only shadcn's semantic colors count as color tokens. Tailwind palette colors such as `red-500` and `white` count as hardcoded. Spacing steps are any multiple of 0.25, which Tailwind v4 accepts (`p-4.25` compiles, `p-4.3` does not). Arbitrary values `[…]` count as tokens only when they reference a theme variable. The full rule list is in `src/shadcn/is-token-value.ts`.
- **DTCG validator**: there is no official JSON Schema for 2025.10, so `validateDtcg` encodes the format and color modules directly. `$extends` is reported as unsupported rather than silently accepted.

## License

This package is MIT-licensed, like the rest of Fixpoint (see the root `LICENSE`).

`vendor/shadcn/` holds an unmodified copy of [shadcn/ui](https://github.com/shadcn-ui/ui) components and theme data. shadcn/ui is MIT-licensed, Copyright (c) 2023 shadcn. Its license text is in `vendor/shadcn/LICENSE.md` and must stay with the vendored files; a test fails if that file is missing or changed. The `generated/` files are derived from the vendored snapshot.
