import {
  parseCssColor,
  parseCssFontFamily,
  parseCssLength,
  parseCssRatio,
  parseCssShadow,
} from "../dtcg/css.js";
import type { DTCGGroup, DTCGTokenFile } from "../dtcg/types.js";
import type { ShadcnTheme } from "./theme.js";

const FONT_WEIGHT_NUMBERS = (v: string) => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`font weight is not numeric: ${v}`);
  return n;
};

/**
 * DTCG 2025.10 export of the effective shadcn/ui theme.
 *
 * Layout (token path ↔ Tailwind utility):
 *  color.light.<name> / color.dark.<name>  ↔ bg-<name>, text-<name>, … (`.dark` class for dark)
 *  radius.<step>                           ↔ rounded-<step>
 *  spacing.unit                            ↔ p-<n> = n × unit (any multiple of 0.25)
 *  font.family|size|line-height|weight|leading ↔ font-<f>, text-<s>, font-<w>, leading-<l>
 *  shadow.<step>                           ↔ shadow-<step>
 * Letter-spacing (`tracking-*`) is defined in `em`, which DTCG dimensions (px | rem) cannot
 * express, so it is not exported; isTokenValue() still accepts the tracking keys.
 */
export function buildShadcnTokens(
  theme: ShadcnTheme,
  meta: { description: string },
): DTCGTokenFile {
  const colorGroup = (vars: Record<string, string>, mode: string): DTCGGroup => {
    const g: DTCGGroup = { $description: `Semantic colors, ${mode} mode` };
    for (const [name, css] of Object.entries(vars)) g[name] = { $value: parseCssColor(css) };
    return g;
  };

  const radius: DTCGGroup = {
    $type: "dimension",
    $description: `Corner radii. Base --radius = ${theme.radiusBase}; steps follow shadcn's calc(var(--radius) * k).`,
    base: { $value: parseCssLength(theme.radiusBase), $description: "--radius" },
  };
  for (const [step, css] of Object.entries(theme.radius))
    radius[step] = { $value: parseCssLength(css) };

  const size: DTCGGroup = { $type: "dimension" };
  const lineHeight: DTCGGroup = {
    $type: "number",
    $description: "Default line-height multiplier paired with each font size",
  };
  for (const [k, v] of Object.entries(theme.fontSize)) {
    size[k] = { $value: parseCssLength(v.size) };
    if (v.lineHeight) lineHeight[k] = { $value: parseCssRatio(v.lineHeight) };
  }

  const family: DTCGGroup = { $type: "fontFamily" };
  for (const [k, v] of Object.entries(theme.fontFamily))
    family[k] = { $value: parseCssFontFamily(v) };

  const weight: DTCGGroup = { $type: "fontWeight" };
  for (const [k, v] of Object.entries(theme.fontWeight))
    weight[k] = { $value: FONT_WEIGHT_NUMBERS(v) };

  const leading: DTCGGroup = { $type: "number" };
  for (const [k, v] of Object.entries(theme.leading)) leading[k] = { $value: parseCssRatio(v) };

  const shadow: DTCGGroup = { $type: "shadow" };
  for (const [k, v] of Object.entries(theme.shadow)) shadow[k] = { $value: parseCssShadow(v) };

  return {
    $description: meta.description,
    color: {
      $type: "color",
      light: colorGroup(theme.colors.light, "light"),
      dark: colorGroup(theme.colors.dark, "dark"),
    },
    radius,
    spacing: {
      $type: "dimension",
      unit: {
        $value: parseCssLength(theme.spacingUnit),
        $description: "Tailwind --spacing; spacing utilities use any multiple of 0.25 × unit",
      },
    },
    font: { family, size, "line-height": lineHeight, weight, leading },
    shadow,
  };
}
