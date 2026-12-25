/**
 * Effective shadcn/ui theme, computed from the vendored snapshot (vendor/shadcn/theme.json):
 *  - semantic colors: registry theme cssVars (light + dark) → Tailwind `--color-<name>`
 *  - radius: shadcn's `--radius-<step>: calc(var(--radius) * k)` overrides Tailwind's defaults;
 *    steps shadcn does not override (e.g. `xs`) keep the Tailwind default
 *  - spacing, type scale, weights, tracking, leading, shadows: Tailwind `@theme default`
 */
import { readFileSync } from "node:fs";

export const VENDOR_DIR = new URL("../../vendor/shadcn/", import.meta.url);

interface ThemeSnapshot {
  theme: string;
  cssVars: { light: Record<string, string>; dark: Record<string, string> };
  radiusScale: Record<string, string>;
  styleCss: CssTree;
  tailwind: Record<string, string>;
}

/** shadcn registry CSS object form: `{ "@layer base": { "body": { "@apply …": {} } } }`. */
export type CssTree = { [selectorOrAtRule: string]: CssTree };

export interface ShadcnTheme {
  name: string;
  /** Semantic color name → CSS color, per mode (no `--` prefix). */
  colors: { light: Record<string, string>; dark: Record<string, string> };
  radiusBase: string;
  /** Radius step → shadcn formula, e.g. `calc(var(--radius) * 0.6)`. */
  radiusFormula: Record<string, string>;
  /** Style-level CSS from the registry style item (imports + base layer). */
  styleCss: CssTree;
  /** Radius step → CSS length (computed). */
  radius: Record<string, string>;
  spacingUnit: string;
  fontFamily: Record<string, string>;
  fontSize: Record<string, { size: string; lineHeight?: string }>;
  fontWeight: Record<string, string>;
  tracking: Record<string, string>;
  leading: Record<string, string>;
  shadow: Record<string, string>;
}

function prefixed(vars: Record<string, string>, prefix: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vars)) {
    if (k.startsWith(prefix) && !k.slice(prefix.length).includes("--")) {
      out[k.slice(prefix.length)] = v;
    }
  }
  return out;
}

function computeRadius(formula: string, base: string): string {
  const m = /^(-?\d*\.?\d+)(rem|px)$/.exec(base);
  if (!m) throw new Error(`unsupported --radius base: ${base}`);
  const [value, unit] = [Number.parseFloat(m[1] as string), m[2] as string];
  if (formula.trim() === "var(--radius)") return base;
  const k = /^calc\(var\(--radius\)\s*\*\s*(\d*\.?\d+)\)$/.exec(formula.trim());
  if (!k) throw new Error(`unsupported radius formula: ${formula}`);
  const v = Math.round(value * Number.parseFloat(k[1] as string) * 10000) / 10000;
  return `${v}${unit}`;
}

export function loadShadcnTheme(): ShadcnTheme {
  const snap = JSON.parse(readFileSync(new URL("theme.json", VENDOR_DIR), "utf8")) as ThemeSnapshot;
  const { radius: radiusBase, ...lightColors } = snap.cssVars.light;
  const { radius: _darkRadius, ...darkColors } = snap.cssVars.dark;
  if (!radiusBase) throw new Error("theme.json: cssVars.light.radius missing");
  const tw = snap.tailwind;

  const radius = prefixed(tw, "--radius-");
  for (const [step, formula] of Object.entries(snap.radiusScale)) {
    radius[step] = computeRadius(formula, radiusBase);
  }

  const fontSize: ShadcnTheme["fontSize"] = {};
  for (const [k, size] of Object.entries(prefixed(tw, "--text-"))) {
    const lh = tw[`--text-${k}--line-height`];
    fontSize[k] = lh ? { size, lineHeight: lh } : { size };
  }

  const fontFamily: Record<string, string> = {};
  for (const f of ["sans", "serif", "mono"]) {
    const v = tw[`--font-${f}`];
    if (v) fontFamily[f] = v;
  }

  const spacingUnit = tw["--spacing"];
  if (!spacingUnit) throw new Error("theme.json: tailwind --spacing missing");

  return {
    name: snap.theme,
    colors: { light: lightColors, dark: darkColors },
    radiusBase,
    radiusFormula: snap.radiusScale,
    styleCss: snap.styleCss,
    radius,
    spacingUnit,
    fontFamily,
    fontSize,
    fontWeight: prefixed(tw, "--font-weight-"),
    tracking: prefixed(tw, "--tracking-"),
    leading: prefixed(tw, "--leading-"),
    shadow: prefixed(tw, "--shadow-"),
  };
}
