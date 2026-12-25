/**
 * Regenerate packages/ds-adapter/generated/* from vendor/shadcn (offline, deterministic):
 *  - shadcn-catalog.json  component catalog (scripts/catalog-extract.ts)
 *  - shadcn.tokens.json   DTCG 2025.10 export (validated before writing)
 *  - globals.css          stylesheet for the render harness
 * A test fails if the committed files drift from what this produces.
 *
 * Usage: pnpm --filter @fixpoint/ds-adapter generate
 */
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateDtcg } from "../src/dtcg/validate.js";
import {
  CATALOG_FILE,
  type CatalogFile,
  createShadcnAdapter,
  GENERATED_DIR,
  GLOBALS_CSS_FILE,
  TOKENS_FILE,
} from "../src/shadcn/adapter.js";
import { renderGlobalsCss } from "../src/shadcn/globals-css.js";
import { loadShadcnTheme, VENDOR_DIR } from "../src/shadcn/theme.js";
import { extractCatalog } from "./catalog-extract.js";

export async function generateAll(): Promise<Record<string, string>> {
  const adapter = createShadcnAdapter();
  const uiDir = new URL("registry/ui/", VENDOR_DIR);
  const uiFiles = (await readdir(uiDir))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => fileURLToPath(new URL(f, uiDir)));
  const catalog: CatalogFile = {
    source: "vendor/shadcn/registry/ui (extracted by scripts/catalog-extract.ts)",
    snapshotVersion: adapter.version,
    files: extractCatalog(uiFiles),
  };

  const tokens = await adapter.tokens();
  const result = validateDtcg(tokens);
  if (!result.valid) {
    throw new Error(
      `DTCG export invalid:\n${result.errors.map((e) => `  ${e.path}: ${e.message}`).join("\n")}`,
    );
  }

  return {
    [CATALOG_FILE]: `${JSON.stringify(catalog, null, 2)}\n`,
    [TOKENS_FILE]: `${JSON.stringify(tokens, null, 2)}\n`,
    [GLOBALS_CSS_FILE]: renderGlobalsCss(loadShadcnTheme()),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const files = await generateAll();
  await mkdir(GENERATED_DIR, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(new URL(name, GENERATED_DIR), content);
    console.log(`wrote generated/${name}`);
  }
}
