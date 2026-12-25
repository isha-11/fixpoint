import type { TokenValueKind } from "../types.js";
import type { ShadcnTheme } from "./theme.js";

/**
 * Token-value test for shadcn/ui on Tailwind v4.
 *
 * Tokenized (true):
 *  - color:  a shadcn semantic color (`primary`, `muted-foreground`, optional `/<opacity>`), or
 *            `var(--<semantic>)` / `var(--color-<semantic>)`. Tailwind palette colors
 *            (`red-500`, `white`, `black`) are NOT design-system tokens.
 *  - space:  a spacing-scale step (any multiple of 0.25, e.g. `4`, `2.5`), `px`, fractions
 *            (`1/2`), size keywords (`full`, `auto`, `screen`, …), `var(--spacing)` or
 *            `calc(var(--spacing) * n)`.
 *  - radius: a theme radius step (`sm` … `4xl`, `xs`), `none`, `full`, the bare default (``), or
 *            `var(--radius…)`.
 *  - font:   a theme font family / size / weight / leading / tracking key, a spacing step (for
 *            `leading-<n>`), or `var(--font…|--text…|--leading…|--tracking…)`.
 *  - shadow: a theme shadow step, `none`, the bare default (``), or `var(--shadow…)`.
 * CSS-wide keywords (`inherit`, `initial`, `unset`, `revert`) and `0` are neutral → true;
 * `transparent` / `current` / `currentColor` are neutral for colors.
 * Everything else — hex/rgb/hsl/oklch literals, px/rem/em lengths, arbitrary `[…]` values that
 * are not themselves token references — is hardcoded → false.
 */
export function createIsTokenValue(theme: ShadcnTheme) {
  const colorNames = new Set([
    ...Object.keys(theme.colors.light),
    ...Object.keys(theme.colors.dark),
  ]);
  const radiusKeys = new Set([...Object.keys(theme.radius), "none", "full", "", "DEFAULT"]);
  const shadowKeys = new Set([...Object.keys(theme.shadow), "none", "", "DEFAULT"]);
  const fontKeys = new Set([
    ...Object.keys(theme.fontFamily),
    ...Object.keys(theme.fontSize),
    ...Object.keys(theme.fontWeight),
    ...Object.keys(theme.leading),
    ...Object.keys(theme.tracking),
    "none", // leading-none
  ]);
  const sizeKeywords = new Set([
    "auto",
    "full",
    "screen",
    "min",
    "max",
    "fit",
    "svh",
    "lvh",
    "dvh",
    "svw",
    "lvw",
    "dvw",
  ]);
  const neutral = new Set(["inherit", "initial", "unset", "revert", "revert-layer", "0"]);

  const isSpacingStep = (s: string) => {
    if (!/^\d+(\.\d+)?$/.test(s)) return false;
    return Number.isInteger(Number.parseFloat(s) * 4);
  };
  const varName = (s: string) => /^var\(\s*--([\w-]+)\s*(,.*)?\)$/.exec(s)?.[1];

  return function isTokenValue({ kind, raw }: { kind: TokenValueKind; raw: string }): boolean {
    let v = raw.trim();
    // Arbitrary values `[...]`: unwrap; they count only if they reference a token variable.
    const arbitrary = /^\[(.*)\]$/.exec(v);
    if (arbitrary) v = (arbitrary[1] as string).replaceAll("_", " ").trim();
    if (neutral.has(v)) return true;

    // Tailwind v4 CSS-variable shorthand: `bg-(--primary)` → raw `(--primary)`.
    const shorthand = /^\((--[\w-]+)\)$/.exec(v);
    if (shorthand) v = `var(${shorthand[1]})`;
    const cssVar = varName(v);
    switch (kind) {
      case "color": {
        if (["transparent", "current", "currentColor", "currentcolor"].includes(v)) return true;
        if (cssVar) return colorNames.has(cssVar.replace(/^color-/, ""));
        if (arbitrary) return false;
        const key = v.replace(/\/(\d+(\.\d+)?|\[[^\]]+\])$/, "");
        return colorNames.has(key);
      }
      case "space": {
        if (cssVar) return cssVar === "spacing";
        if (/^calc\(\s*var\(--spacing\)\s*\*\s*-?\d*\.?\d+\s*\)$/.test(v)) return true;
        if (arbitrary) return false;
        const s = v.replace(/^-/, "");
        return s === "px" || isSpacingStep(s) || /^\d+\/\d+$/.test(s) || sizeKeywords.has(s);
      }
      case "radius": {
        if (cssVar) return /^radius(-[\w]+)?$/.test(cssVar);
        if (arbitrary) return false;
        return radiusKeys.has(v);
      }
      case "font": {
        if (cssVar) return /^(font|text|leading|tracking)-[\w-]+$/.test(cssVar);
        if (arbitrary) return false;
        return fontKeys.has(v) || isSpacingStep(v);
      }
      case "shadow": {
        if (cssVar) return /^shadow(-[\w]+)?$/.test(cssVar);
        if (arbitrary) return false;
        return shadowKeys.has(v);
      }
    }
  };
}
