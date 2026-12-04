/**
 * Design Tokens Format Module 2025.10 (+ Color Module 2025.10) — the subset of shapes we emit.
 * https://www.designtokens.org/tr/2025.10/format/ · https://www.designtokens.org/tr/2025.10/color/
 */

export const DTCG_TYPES = [
  "color",
  "dimension",
  "fontFamily",
  "fontWeight",
  "duration",
  "cubicBezier",
  "number",
  "strokeStyle",
  "border",
  "transition",
  "shadow",
  "gradient",
  "typography",
] as const;
export type DTCGType = (typeof DTCG_TYPES)[number];

export const DTCG_COLOR_SPACES = [
  "srgb",
  "srgb-linear",
  "hsl",
  "hwb",
  "lab",
  "lch",
  "oklab",
  "oklch",
  "display-p3",
  "a98-rgb",
  "prophoto-rgb",
  "rec2020",
  "xyz-d65",
  "xyz-d50",
] as const;
export type DTCGColorSpace = (typeof DTCG_COLOR_SPACES)[number];

export interface DTCGColorValue {
  colorSpace: DTCGColorSpace;
  components: (number | "none")[];
  alpha?: number;
  /** 6-digit CSS hex fallback, e.g. `#ff00ff`. */
  hex?: string;
}

export interface DTCGDimensionValue {
  value: number;
  unit: "px" | "rem";
}

export interface DTCGShadowValue {
  color: DTCGColorValue | string;
  offsetX: DTCGDimensionValue | string;
  offsetY: DTCGDimensionValue | string;
  blur: DTCGDimensionValue | string;
  spread: DTCGDimensionValue | string;
  inset?: boolean;
}

export interface DTCGToken {
  $value: unknown;
  $type?: DTCGType;
  $description?: string;
  $extensions?: Record<string, unknown>;
  $deprecated?: boolean | string;
}

export interface DTCGGroup {
  $type?: DTCGType;
  $description?: string;
  $extensions?: Record<string, unknown>;
  $deprecated?: boolean | string;
  $extends?: string;
  [name: string]: DTCGToken | DTCGGroup | unknown;
}

/** A DTCG token file is a root group. */
export type DTCGTokenFile = DTCGGroup;
