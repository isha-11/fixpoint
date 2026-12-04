/**
 * Snapshot shadcn/ui into packages/ds-adapter/vendor/shadcn.
 *
 * Sources (all MIT):
 *  - component sources + theme vars: the official registry (new-york-v4 style)
 *  - Tailwind default scales:        tailwindcss/theme.css (pinned devDependency)
 *  - radius scale formula:           @shadcn/registry update-theme step (pinned devDependency)
 *
 * The snapshot is committed so builds, tests and the benchmark are offline and reproducible.
 * Re-run only to deliberately upgrade shadcn/ui (that is a dataset/grader version event).
 *
 * Usage: pnpm ds:sync
 */
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REGISTRY_BASE = "https://ui.shadcn.com/r/styles/new-york-v4";
const STYLE = "new-york-v4";
const THEME = "theme-neutral";
const LICENSE_RAW_URL = "https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md";

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(pkgRoot, "vendor", "shadcn");
/** Installed dependency directory (pnpm links direct deps into the package's node_modules). */
const depDir = (name: string) => join(pkgRoot, "node_modules", ...name.split("/"));
const depVersion = async (name: string) =>
  (JSON.parse(await readFile(join(depDir(name), "package.json"), "utf8")) as { version: string })
    .version;

interface RegistryFile {
  path: string;
  type: string;
  content?: string;
  target?: string;
}
interface RegistryItem {
  name: string;
  type: string;
  dependencies?: string[];
  registryDependencies?: string[];
  files?: RegistryFile[];
  cssVars?: { light?: Record<string, string>; dark?: Record<string, string> };
  css?: Record<string, unknown>;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return (await res.json()) as T;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** Extract `--name: value;` declarations from the first `@theme default {` block. */
function parseThemeDefaults(css: string): Record<string, string> {
  const start = css.indexOf("@theme default {");
  if (start < 0) throw new Error("tailwindcss/theme.css: '@theme default {' block not found");
  let depth = 0;
  let end = -1;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) {
      end = i;
      break;
    }
  }
  const block = css.slice(start, end);
  const vars: Record<string, string> = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    const [, name, value] = m;
    if (name && value) vars[name] = value.replace(/\s+/g, " ").trim();
  }
  return vars;
}

/** Keep only the scales the adapter models (spacing, radius, type, shadow). */
function pickTailwindScales(vars: Record<string, string>): Record<string, string> {
  const keep =
    /^--(spacing|radius-[\w]+|font-(sans|serif|mono)|text-[\w]+(--line-height)?|font-weight-[\w]+|tracking-[\w]+|leading-[\w]+|shadow-[\w]+)$/;
  return Object.fromEntries(Object.entries(vars).filter(([k]) => keep.test(k)));
}

/** Read shadcn's v4 radius scale (`--radius-<step>: calc(var(--radius) * k)`) from @shadcn/registry. */
async function readRadiusFormula(): Promise<Record<string, string>> {
  const distDir = join(depDir("@shadcn/registry"), "dist");
  const files = (await readdir(distDir)).filter((f) => f.endsWith(".js"));
  for (const f of files) {
    const src = await readFile(join(distDir, f), "utf8");
    const m = src.match(/r==="radius"\)\{let \w+=(\{[^}]*\})/);
    if (!m?.[1]) continue;
    const out: Record<string, string> = {};
    for (const kv of m[1].matchAll(/"?([\w]+)"?:"([^"]+)"/g)) {
      if (kv[1] && kv[2]) out[kv[1]] = kv[2];
    }
    if (Object.keys(out).length === 0) throw new Error("radius formula found but empty");
    return out;
  }
  throw new Error("radius formula not found in @shadcn/registry dist — shadcn changed; review");
}

async function main() {
  const registry = await getJson<{ items: RegistryItem[] }>(`${REGISTRY_BASE}/registry.json`);
  const uiNames = registry.items.filter((i) => i.type === "registry:ui").map((i) => i.name);
  if (uiNames.length === 0) throw new Error("registry has no registry:ui items");

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const files: Record<string, string> = {};
  const items: { name: string; type: string; dependencies: string[]; files: string[] }[] = [];
  const queue = [...uiNames];
  const seen = new Set<string>();

  while (queue.length > 0) {
    const name = queue.shift() as string;
    if (seen.has(name)) continue;
    seen.add(name);
    const item = await getJson<RegistryItem>(`${REGISTRY_BASE}/${name}.json`);
    const written: string[] = [];
    for (const f of item.files ?? []) {
      if (f.content === undefined) throw new Error(`${name}: file ${f.path} has no content`);
      const rel = f.path.replace(new RegExp(`^registry/${STYLE}/`), "");
      const dest = join("registry", rel).replaceAll("\\", "/");
      await mkdir(dirname(join(outDir, dest)), { recursive: true });
      await writeFile(join(outDir, dest), f.content);
      files[dest] = sha256(f.content);
      written.push(dest);
    }
    items.push({
      name,
      type: item.type,
      dependencies: item.dependencies ?? [],
      files: written,
    });
    for (const dep of item.registryDependencies ?? []) {
      if (/^https?:|^@/.test(dep)) throw new Error(`${name}: external registry dependency ${dep}`);
      queue.push(dep);
    }
  }

  const theme = await getJson<RegistryItem>(`${REGISTRY_BASE}/${THEME}.json`);
  if (!theme.cssVars?.light || !theme.cssVars.dark) throw new Error(`${THEME}: missing cssVars`);

  const style = await getJson<RegistryItem>(`${REGISTRY_BASE}/index.json`);
  if (style.type !== "registry:style" || !style.css) throw new Error("index: missing style css");

  const twThemePath = join(depDir("tailwindcss"), "theme.css");
  const tailwind = pickTailwindScales(parseThemeDefaults(await readFile(twThemePath, "utf8")));
  const radiusScale = await readRadiusFormula();

  const versions = {
    shadcn: await depVersion("shadcn"),
    "@shadcn/registry": await depVersion("@shadcn/registry"),
    tailwindcss: await depVersion("tailwindcss"),
  };

  const themeJson = {
    $comment:
      "Snapshot of shadcn/ui theme inputs. cssVars from the registry theme item; styleCss from the registry style item (index); tailwind from tailwindcss/theme.css '@theme default'; radiusScale from @shadcn/registry update-theme.",
    theme: THEME,
    cssVars: theme.cssVars,
    styleCss: style.css,
    styleDependencies: style.dependencies ?? [],
    styleDevDependencies: (style as { devDependencies?: string[] }).devDependencies ?? [],
    radiusScale,
    tailwind,
  };
  const themeText = `${JSON.stringify(themeJson, null, 2)}\n`;
  await writeFile(join(outDir, "theme.json"), themeText);
  files["theme.json"] = sha256(themeText);

  // MIT requires the notice to travel with the code. Kept out of `files` so the license text
  // does not change the adapter version.
  const licenseRes = await fetch(LICENSE_RAW_URL);
  if (!licenseRes.ok) throw new Error(`GET ${LICENSE_RAW_URL} → ${licenseRes.status}`);
  const licenseText = await licenseRes.text();
  if (!/^MIT License/.test(licenseText))
    throw new Error("shadcn/ui LICENSE.md is no longer MIT; review");
  await writeFile(join(outDir, "LICENSE.md"), licenseText);

  items.sort((a, b) => a.name.localeCompare(b.name));
  const snapshot = {
    $comment: "Provenance for vendor/shadcn. Generated by scripts/sync-shadcn.ts; do not edit.",
    source: REGISTRY_BASE,
    style: STYLE,
    theme: THEME,
    fetchedAt: new Date().toISOString(),
    license: {
      spdx: "MIT",
      source: "https://github.com/shadcn-ui/ui/blob/main/LICENSE.md",
      file: "LICENSE.md",
      sha256: sha256(licenseText),
    },
    versions,
    items,
    files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))),
  };
  await writeFile(join(outDir, "snapshot.json"), `${JSON.stringify(snapshot, null, 2)}\n`);

  console.log(
    `vendored ${items.length} registry items (${uiNames.length} ui), ${Object.keys(files).length} files → ${outDir}`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
