/**
 * pnpm ds:inspect [--json] [--out <file.tokens.json>]
 * Prints the adapter's component and token counts and validates its DTCG export.
 * Exit code 1 if the DTCG export is invalid.
 */
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { validateDtcg } from "../dtcg/validate.js";
import { createShadcnAdapter } from "../shadcn/adapter.js";

const { values } = parseArgs({
  options: { json: { type: "boolean", default: false }, out: { type: "string" } },
});

const adapter = createShadcnAdapter();
const [components, tokens] = await Promise.all([adapter.components(), adapter.tokens()]);
const dtcg = validateDtcg(tokens);
const modules = new Set(components.map((c) => c.importPath));
const topGroups = Object.fromEntries(
  Object.keys(tokens)
    .filter((k) => !k.startsWith("$"))
    .map((k) => [k, validateDtcg({ [k]: tokens[k] }).tokenCount]),
);

const summary = {
  adapter: { id: adapter.id, version: adapter.version, license: adapter.license },
  components: { count: components.length, modules: modules.size },
  tokens: { count: dtcg.tokenCount, byType: dtcg.tokensByType, byGroup: topGroups },
  rawEquivalents: Object.keys(adapter.rawEquivalents()).length,
  dtcg: { valid: dtcg.valid, errors: dtcg.errors, warnings: dtcg.warnings.length },
  harness: adapter.harness,
};

if (values.out) {
  await writeFile(values.out, `${JSON.stringify(tokens, null, 2)}\n`);
}

if (values.json) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  const fmt = (o: Record<string, number | undefined>) =>
    Object.entries(o)
      .map(([k, v]) => `${k} ${v}`)
      .join(", ");
  console.log(`${adapter.id} ${adapter.version} (${adapter.license})`);
  console.log(`components: ${components.length} (from ${modules.size} modules)`);
  console.log(`tokens:     ${dtcg.tokenCount}`);
  console.log(`  by type:  ${fmt(dtcg.tokensByType)}`);
  console.log(`  by group: ${fmt(topGroups)}`);
  console.log(`raw HTML → DS equivalents: ${summary.rawEquivalents}`);
  console.log(
    `DTCG 2025.10: ${dtcg.valid ? "valid" : `INVALID (${dtcg.errors.length} errors)`}, ${dtcg.warnings.length} warnings`,
  );
  for (const e of dtcg.errors) console.log(`  ✗ ${e.path}: ${e.message}`);
  if (values.out) console.log(`wrote ${values.out}`);
}

if (!dtcg.valid) process.exitCode = 1;
