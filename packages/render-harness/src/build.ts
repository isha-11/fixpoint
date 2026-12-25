/**
 * Bundle a candidate TSX string into a static page with Vite (in memory, nothing written to disk
 * except the per-render work dir). The candidate is untrusted: bundling never executes it, and
 * the import policy below keeps it from pulling files or packages outside the allowlist.
 */
import { copyFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { build, normalizePath, type Plugin } from "vite";
import { CANDIDATE_PACKAGES, type HarnessProfile, PAGE_DIR } from "./profile.js";
import type { RenderJob } from "./types.js";

export interface PageFile {
  body: Uint8Array;
  contentType: string;
}
/** URL pathname (e.g. `/index.html`, `/assets/index-abc.js`) → file. */
export type PageBundle = Map<string, PageFile>;

export class BuildError extends Error {
  override name = "BuildError";
}

const V_CANDIDATE = "virtual:fixpoint/candidate";
const V_PROVIDER = "virtual:fixpoint/provider";
const V_ENTRY_CSS = "virtual:fixpoint/entry.css";
const PROVIDER_ID = "\0fixpoint-provider.tsx";

/** CSS appended after the design system's stylesheet: removes motion so frames are stable. */
const DETERMINISM_CSS = `
/* render-harness: no motion, no caret, no smooth scrolling */
*, *::before, *::after {
  animation-duration: 0s !important;
  animation-delay: 0s !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0s !important;
  transition-delay: 0s !important;
  caret-color: transparent !important;
  scroll-behavior: auto !important;
}
`;

const BARE = /^(?:@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*(?:\/.*)?$/i;

function packageName(specifier: string): string {
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

export function isAllowedCandidatePackage(specifier: string): boolean {
  return (
    BARE.test(specifier) &&
    (CANDIDATE_PACKAGES as readonly string[]).includes(packageName(specifier))
  );
}

/**
 * Import policy and module wiring:
 *  - the candidate may import DS aliases and allowlisted packages only; no relative/absolute
 *    paths, no `?query` imports (`?raw`, `?url`), no `import.meta` (blocks `import.meta.glob`)
 *  - bare imports from harness-owned files (page entry, vendored DS sources) resolve from this
 *    package, so vendored components find React, Radix, etc.
 */
export function harnessPlugin(profile: HarnessProfile, workDir: string): Plugin {
  const work = normalizePath(workDir);
  const candidateFile = `${work}/candidate.tsx`;
  const anchor = normalizePath(join(PAGE_DIR, "main.tsx"));
  const trustedDirs = [work, ...profile.sourceDirs.map((d) => normalizePath(d))];
  const isTrusted = (id: string) => trustedDirs.some((d) => id.startsWith(`${d}/`));

  return {
    name: "fixpoint:harness",
    enforce: "pre",
    async resolveId(source, importer) {
      if (source === V_CANDIDATE) return candidateFile;
      if (source === V_ENTRY_CSS) return `${work}/entry.css`;
      if (source === V_PROVIDER) return PROVIDER_ID;
      if (!importer) return null;
      const from = normalizePath(importer);

      if (from === candidateFile) {
        if (/[?#]/.test(source)) {
          this.error(`import "${source}" is not allowed in a candidate (query/fragment imports)`);
        }
        const alias = profile.resolveAlias(source);
        if (alias) return alias;
        if (isAllowedCandidatePackage(source)) {
          const r = await this.resolve(source, anchor, { skipSelf: true });
          if (r) return r;
        }
        this.error(`import "${source}" is not available in the render harness`);
      }

      if (from === PROVIDER_ID || isTrusted(from)) {
        const alias = profile.resolveAlias(source);
        if (alias) return alias;
        if (BARE.test(source) && !source.startsWith("virtual:")) {
          return this.resolve(source, anchor, { skipSelf: true });
        }
      }
      return null;
    },
    load(id) {
      if (id !== PROVIDER_ID) return null;
      if (profile.providerImport && profile.providerName) {
        return `export { ${profile.providerName} as default } from ${JSON.stringify(profile.providerImport)};`;
      }
      return "export default function Provider({ children }) { return children; }";
    },
    transform(code, id) {
      if (normalizePath(id) === candidateFile && /\bimport\s*\.\s*meta\b/.test(code)) {
        this.error("`import.meta` is not allowed in a candidate");
      }
      return null;
    },
  };
}

function indexHtml(job: RenderJob): string {
  const cls = job.colorScheme === "dark" ? ' class="dark"' : "";
  return `<!doctype html>
<html lang="en"${cls}>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Fixpoint render</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
`;
}

function entryCss(profile: HarnessProfile): string {
  const q = (p: string) => JSON.stringify(normalizePath(p));
  return [
    `@import ${q(profile.cssEntry)};`,
    ...profile.sourceDirs.map((d) => `@source ${q(d)};`),
    DETERMINISM_CSS,
  ].join("\n");
}

const CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  woff2: "font/woff2",
  woff: "font/woff",
  json: "application/json",
};

function contentType(fileName: string): string {
  const ext = fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase();
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

/** Make build errors stable and machine-independent: no ANSI codes, no host paths. */
export function scrubBuildError(message: string, workDir: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: strips ANSI color codes
  let out = message.replace(/\u001b\[[0-9;]*m/g, "");
  for (const v of [workDir, normalizePath(workDir), workDir.replaceAll("\\", "/")]) {
    out = out.replaceAll(v, "<work>");
  }
  // Relative spellings of the work dir (e.g. `../../Temp/fixpoint-render-abc/candidate.tsx`).
  out = out.replace(/[^\s"'`([]*fixpoint-render-[A-Za-z0-9]+/g, "<work>");
  // pnpm store paths → `node_modules/<pkg>/...`.
  out = out.replace(/[^\s"'`([]*node_modules\/\.pnpm\/[^/]+\/node_modules\//g, "node_modules/");
  out = out.replaceAll(normalizePath(PAGE_DIR), "<harness>");
  // Bundler stack frames are harness internals, not the candidate's problem.
  return out
    .split("\n")
    .filter((line) => !/^\s+at\s/.test(line))
    .join("\n")
    .trim();
}

/** Bundle `job.tsx` into a static page. Throws BuildError when the candidate does not bundle. */
export async function buildPage(
  job: RenderJob,
  profile: HarnessProfile,
  workDir: string,
): Promise<PageBundle> {
  await Promise.all([
    writeFile(join(workDir, "candidate.tsx"), job.tsx, "utf8"),
    writeFile(join(workDir, "index.html"), indexHtml(job), "utf8"),
    writeFile(join(workDir, "entry.css"), entryCss(profile), "utf8"),
    copyFile(join(PAGE_DIR, "main.tsx"), join(workDir, "main.tsx")),
  ]);

  let output: Awaited<ReturnType<typeof build>>;
  try {
    output = await build({
      configFile: false,
      envFile: false,
      root: workDir,
      base: "/",
      mode: "production",
      logLevel: "silent",
      clearScreen: false,
      publicDir: false,
      cacheDir: join(workDir, ".vite"),
      plugins: [harnessPlugin(profile, workDir), react(), tailwindcss()],
      build: {
        write: false,
        outDir: join(workDir, "dist"),
        emptyOutDir: false,
        modulePreload: false,
        minify: false,
        sourcemap: false,
        reportCompressedSize: false,
        copyPublicDir: false,
        target: "esnext",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new BuildError(scrubBuildError(message, workDir));
  }

  const outputs = Array.isArray(output) ? output : [output];
  const bundle: PageBundle = new Map();
  for (const out of outputs) {
    if (!("output" in out)) throw new Error("unexpected Vite build result (watcher)");
    for (const item of out.output) {
      const body =
        item.type === "chunk"
          ? new TextEncoder().encode(item.code)
          : typeof item.source === "string"
            ? new TextEncoder().encode(item.source)
            : item.source;
      bundle.set(`/${item.fileName}`, { body, contentType: contentType(item.fileName) });
    }
  }
  if (!bundle.has("/index.html")) throw new Error("Vite build produced no index.html");
  return bundle;
}
