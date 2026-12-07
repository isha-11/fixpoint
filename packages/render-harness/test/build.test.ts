import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createShadcnAdapter } from "@fixpoint/ds-adapter";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { BuildError, buildPage, isAllowedCandidatePackage, scrubBuildError } from "../src/build.js";
import {
  CANDIDATE_PACKAGES,
  type HarnessProfile,
  PACKAGE_DIR,
  profileFor,
} from "../src/profile.js";
import { RenderJobSchema } from "../src/types.js";

let profile: HarnessProfile;
const dirs: string[] = [];
beforeAll(() => {
  profile = profileFor(createShadcnAdapter());
});
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function buildTsx(tsx: string) {
  const dir = await mkdtemp(join(tmpdir(), "fixpoint-render-test-"));
  dirs.push(dir);
  return buildPage(RenderJobSchema.parse({ tsx }), profile, dir);
}
const text = (b: Uint8Array) => new TextDecoder().decode(b);

describe("candidate import policy", () => {
  it.each([
    "react",
    "react-dom/client",
    "lucide-react",
    "@hookform/resolvers/zod",
    "radix-ui",
    "sonner",
  ])("allows %s", (s) => expect(isAllowedCandidatePackage(s)).toBe(true));

  it.each([
    "fs",
    "node:fs",
    "child_process",
    "playwright",
    "vite",
    "@fixpoint/ds-adapter",
    "../secret",
    "/etc/passwd",
    "lucide-react?raw",
    "https://esm.sh/react",
  ])("rejects %s", (s) => expect(isAllowedCandidatePackage(s)).toBe(false));

  it("every allowlisted package is a runtime dependency of this package", () => {
    const pkg = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    for (const name of CANDIDATE_PACKAGES) expect(pkg.dependencies, name).toHaveProperty(name);
  });

  it("covers every third-party import in the vendored design system", () => {
    const uiDir = join(profile.sourceDirs[0] as string, "ui");
    const missing = new Set<string>();
    for (const f of readdirSync(uiDir)) {
      const src = readFileSync(join(uiDir, f), "utf8");
      for (const [, spec] of src.matchAll(/from\s+"([^"]+)"/g)) {
        if (!spec || spec.startsWith(".") || profile.resolveAlias(spec)) continue;
        if (!isAllowedCandidatePackage(spec)) missing.add(spec);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("maps DS aliases to vendored files and refuses path tricks", () => {
    expect(profile.resolveAlias("@/components/ui/button")).toMatch(
      /registry[\\/]ui[\\/]button\.tsx$/,
    );
    expect(profile.resolveAlias("@/registry/new-york-v4/ui/label")).toMatch(/label\.tsx$/);
    expect(profile.resolveAlias("@/hooks/use-mobile")).toMatch(/use-mobile\.ts$/);
    expect(profile.resolveAlias("@/lib/utils")).toMatch(/page[\\/]cn\.ts$/);
    expect(profile.resolveAlias("@/components/ui/../../snapshot")).toBeNull();
    expect(profile.resolveAlias("@/components/ui/does-not-exist")).toBeNull();
  });
});

describe("buildPage", () => {
  it("bundles a candidate with DS components and generates its Tailwind classes", async () => {
    const bundle = await buildTsx(`
      import { Button } from "@/components/ui/button";
      import { Mail } from "lucide-react";
      export default function App() {
        return <div className="p-[13px] bg-secondary"><Button><Mail /> Send</Button></div>;
      }`);
    const paths = [...bundle.keys()];
    expect(paths).toContain("/index.html");
    const css = paths
      .filter((p) => p.endsWith(".css"))
      .map((p) => text(bundle.get(p)?.body ?? new Uint8Array()));
    expect(css).toHaveLength(1);
    // Candidate-only utilities prove the candidate file was scanned.
    expect(css[0]).toContain("p-\\[13px\\]");
    expect(css[0]).toContain(".bg-secondary");
    // DS component classes and the harness motion override are present.
    expect(css[0]).toContain(".bg-primary");
    expect(css[0]).toContain("animation-duration: 0s !important");
    const html = text(bundle.get("/index.html")?.body ?? new Uint8Array());
    expect(html).not.toContain('class="dark"');
  });

  it.each([
    ['import x from "/etc/passwd?raw"; export default () => x;', /not allowed in a candidate/],
    [
      'import fs from "node:fs"; export default () => String(fs);',
      /not available in the render harness/,
    ],
    ['import x from "./other"; export default () => x;', /not available in the render harness/],
    [
      'import x from "framer-motion"; export default () => x;',
      /not available in the render harness/,
    ],
    ['const m = import.meta.glob("/**"); export default () => String(m);', /import\.meta/],
    ["export default function App( { return null }", /./],
  ])("fails the build for %s", async (tsx, message) => {
    const err = await buildTsx(tsx).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BuildError);
    expect((err as Error).message).toMatch(message);
    expect((err as Error).message).not.toMatch(/fixpoint-render-test-/);
  });
});

describe("scrubBuildError", () => {
  it("removes ANSI codes, work-dir paths, pnpm store paths and stack frames", () => {
    const work = "C:\\Temp\\fixpoint-render-abc123";
    const msg = [
      "\u001b[31mBuild failed",
      "─[ ../../Temp/fixpoint-render-abc123/candidate.tsx:7:10 ]",
      '"X" is not exported by "../../node_modules/.pnpm/lucide-react@1.0.0_x/node_modules/lucide-react/dist/x.mjs"',
      "    at error (C:\\x\\rolldown.mjs:1:1)\u001b[39m",
    ].join("\n");
    const out = scrubBuildError(msg, work);
    expect(out).toBe(
      'Build failed\n─[ <work>/candidate.tsx:7:10 ]\n"X" is not exported by "node_modules/lucide-react/dist/x.mjs"',
    );
  });
});
