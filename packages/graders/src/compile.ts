/**
 * compile grader: TypeScript 7 `tsc --noEmit` (the repo's `typescript`) against the design
 * system's types. Pass = zero errors. Type checking never executes candidate code, so it runs on
 * the host; imports are checked against the render harness's allowlist first, so `tsc` only
 * reads files the harness would also accept.
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { DesignSystemAdapter } from "@fixpoint/ds-adapter";
import {
  PACKAGE_DIR as HARNESS_DIR,
  type HarnessProfile,
  isAllowedCandidatePackage,
  PAGE_DIR,
  profileFor,
} from "@fixpoint/render-harness";
import { COMPILE_TIMEOUT_MS } from "./config.js";
import type { SourceFacts } from "./source.js";
import type { GraderResult } from "./types.js";

const require = createRequire(import.meta.url);

export interface CompileEnv {
  tscPath: string;
  typescriptVersion: string;
  /** tsconfig `paths`: absolute targets for DS aliases and for every bare package. */
  paths: Record<string, string[]>;
  profile: HarnessProfile;
}

/**
 * Compile environment for shadcn/ui. Like the harness profile, the alias layout is per design
 * system because the adapter contract has no module-resolution field (ROADMAP decision row).
 * Bare imports resolve from the render harness's dependencies (the packages candidates may use),
 * `@types/*` first so typed declarations win over the untyped JS entry.
 */
export function compileEnvFor(adapter: DesignSystemAdapter): CompileEnv {
  if (adapter.id !== "shadcn-ui") throw new Error(`no compile environment for "${adapter.id}"`);
  const tsPkg = require.resolve("typescript/package.json");
  const registry = join(
    dirname(require.resolve("@fixpoint/ds-adapter/vendor/shadcn/snapshot.json")),
    "registry",
  );
  const slash = (p: string) => p.replaceAll("\\", "/");
  const ui = slash(join(registry, "ui", "*"));
  const hooks = slash(join(registry, "hooks", "*"));
  const cn = slash(join(PAGE_DIR, "cn.ts"));
  const modules = slash(join(HARNESS_DIR, "node_modules"));
  return {
    tscPath: join(dirname(tsPkg), "bin", "tsc"),
    typescriptVersion: (require(tsPkg) as { version: string }).version,
    paths: {
      "@/components/ui/*": [ui],
      "@/registry/new-york-v4/ui/*": [ui],
      "@/hooks/*": [hooks],
      "@/registry/new-york-v4/hooks/*": [hooks],
      "@/lib/utils": [cn],
      cn: [cn],
      "*": [`${modules}/@types/*`, `${modules}/*`],
    },
    profile: profileFor(adapter),
  };
}

export const COMPILER_OPTIONS = {
  strict: true,
  target: "es2023",
  lib: ["es2023", "dom", "dom.iterable"],
  module: "esnext",
  moduleResolution: "bundler",
  jsx: "react-jsx",
  noEmit: true,
  skipLibCheck: true,
  isolatedModules: true,
  types: [],
} as const;

export interface TscDiagnostic {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
}

const DIAG = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/;

export function parseTscOutput(out: string): TscDiagnostic[] {
  const diags: TscDiagnostic[] = [];
  for (const line of out.split(/\r?\n/)) {
    const m = DIAG.exec(line);
    if (m) {
      diags.push({
        file: (m[1] as string).replaceAll("\\", "/").split("/").pop() as string,
        line: Number(m[2]),
        column: Number(m[3]),
        code: m[4] as string,
        message: m[5] as string,
      });
    } else if (/^\s+\S/.test(line) && diags.length > 0) {
      const last = diags[diags.length - 1] as TscDiagnostic;
      last.message += `\n${line.trim()}`;
    }
  }
  return diags;
}

function runTsc(
  env: CompileEnv,
  cwd: string,
): Promise<{ code: number | null; out: string; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [env.tscPath, "-p", "tsconfig.json", "--pretty", "false"],
      {
        cwd,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let out = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, COMPILE_TIMEOUT_MS);
    child.stdout.on("data", (d: Buffer) => {
      if (out.length < 200_000) out += d.toString("utf8");
    });
    child.stderr.on("data", (d: Buffer) => {
      if (out.length < 200_000) out += d.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, out, timedOut });
    });
  });
}

/** Module references the harness would refuse (same rule as the render harness bundler). */
export function disallowedModules(facts: SourceFacts, profile: HarnessProfile) {
  return facts.modules.filter(
    (m) =>
      m.kind === "triple-slash" ||
      !(
        (m.specifier.startsWith("@/") && profile.resolveAlias(m.specifier) !== null) ||
        isAllowedCandidatePackage(m.specifier)
      ),
  );
}

const MAX_LISTED = 20;

export async function gradeCompile(
  tsx: string,
  facts: SourceFacts,
  env: CompileEnv,
): Promise<GraderResult> {
  const t0 = performance.now();
  const done = (pass: boolean, details: Record<string, unknown>): GraderResult => ({
    grader: "compile",
    applicable: true,
    pass,
    score: pass ? 1 : 0,
    details: { typescript: env.typescriptVersion, ...details },
    durationMs: Math.round(performance.now() - t0),
  });

  const refused = disallowedModules(facts, env.profile);
  if (refused.length > 0) {
    return done(false, {
      errors: refused.length,
      disallowedImports: refused.slice(0, MAX_LISTED),
    });
  }

  const dir = await mkdtemp(join(tmpdir(), "fixpoint-compile-"));
  try {
    await Promise.all([
      writeFile(join(dir, "candidate.tsx"), tsx, "utf8"),
      writeFile(
        join(dir, "tsconfig.json"),
        JSON.stringify({
          compilerOptions: { ...COMPILER_OPTIONS, paths: env.paths },
          files: ["candidate.tsx"],
        }),
        "utf8",
      ),
    ]);
    const { code, out, timedOut } = await runTsc(env, dir);
    if (timedOut) return done(false, { errors: 1, error: `tsc exceeded ${COMPILE_TIMEOUT_MS}ms` });
    const diags = parseTscOutput(out);
    if (code !== 0 && diags.length === 0) {
      throw new Error(`tsc exited with ${code} and no diagnostics:\n${out.slice(0, 2_000)}`);
    }
    return done(diags.length === 0, {
      errors: diags.length,
      diagnostics: diags.slice(0, MAX_LISTED),
    });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
