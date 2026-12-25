import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DesignSystemAdapter } from "@fixpoint/ds-adapter";

const require = createRequire(import.meta.url);

/** Root of this package (works from src/ under tsx/vitest and from dist/ after build). */
export const PACKAGE_DIR = fileURLToPath(new URL("..", import.meta.url));
export const PAGE_DIR = join(PACKAGE_DIR, "page");

/**
 * Packages a candidate may import (exact name or a subpath of it). They are this package's
 * runtime dependencies: React, the icon set candidates are expected to use, and every
 * third-party module the vendored design-system components import.
 * Anything else fails the build with "not available in the render harness".
 */
export const CANDIDATE_PACKAGES = [
  "react",
  "react-dom",
  "lucide-react",
  "class-variance-authority",
  "clsx",
  "tailwind-merge",
  "radix-ui",
  "cmdk",
  "vaul",
  "sonner",
  "recharts",
  "react-day-picker",
  "embla-carousel-react",
  "input-otp",
  "react-resizable-panels",
  "react-hook-form",
  "@hookform/resolvers",
  "zod",
  "next-themes",
  "date-fns",
  "@base-ui/react",
  "@shadcn/react",
] as const;

/**
 * How the harness mounts one design system: its stylesheet, which directories Tailwind scans,
 * how its import aliases map to files, and an optional provider component.
 */
export interface HarnessProfile {
  dsId: string;
  dsVersion: string;
  cssEntry: string;
  /** Directories whose class names Tailwind must generate CSS for (besides the candidate). */
  sourceDirs: string[];
  /** Maps a DS import alias (e.g. `@/components/ui/button`) to an absolute file, or null. */
  resolveAlias(specifier: string): string | null;
  providerImport?: string | undefined;
  providerName?: string | undefined;
}

function firstExisting(base: string, exts: string[]): string | null {
  for (const ext of exts) {
    if (existsSync(base + ext)) return base + ext;
  }
  return null;
}

/**
 * shadcn/ui. The adapter contract (A1 §4) has no field for module resolution, so the alias
 * layout lives here: candidates import `@/components/ui/<name>` (the catalog's importPath) and
 * `@/lib/utils`; the vendored registry files import `cn` and `@/registry/new-york-v4/...`.
 */
export function shadcnProfile(adapter: DesignSystemAdapter): HarnessProfile {
  const vendorDir = dirname(require.resolve("@fixpoint/ds-adapter/vendor/shadcn/snapshot.json"));
  const uiDir = join(vendorDir, "registry", "ui");
  const hooksDir = join(vendorDir, "registry", "hooks");
  const cnFile = join(PAGE_DIR, "cn.ts");
  const safeName = /^[a-z0-9][a-z0-9-]*$/;

  return {
    dsId: adapter.id,
    dsVersion: adapter.version,
    cssEntry: adapter.harness.cssEntry,
    sourceDirs: [join(vendorDir, "registry")],
    providerImport: adapter.harness.providerImport,
    providerName: adapter.harness.providerName,
    resolveAlias(specifier) {
      if (specifier === "cn" || specifier === "@/lib/utils") return cnFile;
      const ui = /^@\/(?:components\/ui|registry\/new-york-v4\/ui)\/(.+)$/.exec(specifier);
      if (ui?.[1] && safeName.test(ui[1]))
        return firstExisting(join(uiDir, ui[1]), [".tsx", ".ts"]);
      const hook = /^@\/(?:hooks|registry\/new-york-v4\/hooks)\/(.+)$/.exec(specifier);
      if (hook?.[1] && safeName.test(hook[1])) {
        return firstExisting(join(hooksDir, hook[1]), [".ts", ".tsx"]);
      }
      return null;
    },
  };
}

export function profileFor(adapter: DesignSystemAdapter): HarnessProfile {
  if (adapter.id === "shadcn-ui") return shadcnProfile(adapter);
  throw new Error(`render-harness has no profile for design system "${adapter.id}"`);
}
