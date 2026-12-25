/** Convert the CSS values found in shadcn/Tailwind theme variables to DTCG 2025.10 values. */
import type { DTCGColorValue, DTCGDimensionValue, DTCGShadowValue } from "./types.js";

const round = (n: number, digits = 4) => {
  const f = 10 ** digits;
  const r = Math.round(n * f) / f;
  return Object.is(r, -0) ? 0 : r;
};

/** Split on a separator at parenthesis depth 0 and outside quotes. */
export function splitTopLevel(input: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = "";
  for (const ch of input) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (depth === 0 && ch === sep) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseNumberOrPercent(token: string, percentScale: number): number {
  const t = token.trim();
  if (t.endsWith("%")) return (Number.parseFloat(t) / 100) * percentScale;
  const n = Number.parseFloat(t);
  if (!Number.isFinite(n)) throw new Error(`not a number: ${token}`);
  return n;
}

/** sRGB channel (0..1, gamma-encoded) from linear light. */
const gammaEncode = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/**
 * OKLCH → 6-digit sRGB hex (gamut-clipped by clamping). Used only as the DTCG `hex` fallback;
 * the canonical value stays in oklch. Matrices: Björn Ottosson, "A perceptual color space for
 * image processing" (https://bottosson.github.io/posts/oklab/).
 */
export function oklchToHex(l: number, c: number, hDeg: number): string {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return `#${rgb
    .map((ch) => {
      const v = Math.round(Math.min(1, Math.max(0, gammaEncode(ch))) * 255);
      return v.toString(16).padStart(2, "0");
    })
    .join("")}`;
}

/** Parse `oklch(L C H [/ A])`, `rgb(R G B [/ A])` or `#rrggbb` into a DTCG color value. */
export function parseCssColor(css: string): DTCGColorValue {
  const s = css.trim();
  const fn = /^(oklch|rgba?)\((.*)\)$/i.exec(s);
  if (fn) {
    const name = (fn[1] as string).toLowerCase();
    const [channels, alphaPart] = (fn[2] as string).split("/").map((x) => x.trim());
    const parts = (channels as string).split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 3) throw new Error(`expected 3 channels: ${css}`);
    const alpha = alphaPart === undefined ? undefined : round(parseNumberOrPercent(alphaPart, 1));
    if (name === "oklch") {
      const l = round(parseNumberOrPercent(parts[0] as string, 1));
      const c = round(parseNumberOrPercent(parts[1] as string, 0.4));
      const h = round(Number.parseFloat(parts[2] as string));
      const v: DTCGColorValue = { colorSpace: "oklch", components: [l, c, h] };
      if (alpha !== undefined && alpha !== 1) v.alpha = alpha;
      v.hex = oklchToHex(l, c, h);
      return v;
    }
    const rgb = parts.map((p) => round(parseNumberOrPercent(p, 255) / 255));
    const v: DTCGColorValue = { colorSpace: "srgb", components: rgb };
    if (alpha !== undefined && alpha !== 1) v.alpha = alpha;
    v.hex = `#${rgb
      .map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
    return v;
  }
  const hex = /^#([0-9a-f]{6})$/i.exec(s);
  if (hex) {
    const n = hex[1] as string;
    const comps = [0, 2, 4].map((i) => round(Number.parseInt(n.slice(i, i + 2), 16) / 255));
    return { colorSpace: "srgb", components: comps, hex: `#${n.toLowerCase()}` };
  }
  throw new Error(`unsupported CSS color: ${css}`);
}

/** Parse `0`, `12px`, `0.625rem` into a DTCG dimension. Other units throw. */
export function parseCssLength(css: string): DTCGDimensionValue {
  const s = css.trim();
  if (s === "0") return { value: 0, unit: "px" };
  const m = /^(-?\d*\.?\d+)(px|rem)$/.exec(s);
  if (!m) throw new Error(`unsupported CSS length for DTCG dimension: ${css}`);
  return { value: round(Number.parseFloat(m[1] as string)), unit: m[2] as "px" | "rem" };
}

/** Parse a CSS `box-shadow` value (one or more layers) into DTCG shadow layers. */
export function parseCssShadow(css: string): DTCGShadowValue[] {
  return splitTopLevel(css, ",").map((layer) => {
    const tokens = splitTopLevel(layer, " ");
    const inset = tokens[0] === "inset";
    const rest = inset ? tokens.slice(1) : tokens;
    const colorIdx = rest.findIndex((t) => /^(oklch|rgba?)\(|^#/.test(t));
    if (colorIdx < 0) throw new Error(`shadow layer without color: ${layer}`);
    const lengths = rest.filter((_, i) => i !== colorIdx).map(parseCssLength);
    if (lengths.length < 2 || lengths.length > 4) throw new Error(`bad shadow layer: ${layer}`);
    const zero: DTCGDimensionValue = { value: 0, unit: "px" };
    const v: DTCGShadowValue = {
      color: parseCssColor(rest[colorIdx] as string),
      offsetX: lengths[0] as DTCGDimensionValue,
      offsetY: lengths[1] as DTCGDimensionValue,
      blur: lengths[2] ?? zero,
      spread: lengths[3] ?? zero,
    };
    if (inset) v.inset = true;
    return v;
  });
}

/** Parse a CSS `font-family` list into an array of family names (quotes removed). */
export function parseCssFontFamily(css: string): string[] {
  return splitTopLevel(css, ",").map((f) => f.replace(/^['"]|['"]$/g, "").trim());
}

/** Evaluate a unitless `calc(a / b)` or plain number (Tailwind line-height ratios). */
export function parseCssRatio(css: string): number {
  const s = css.trim();
  const m = /^calc\(\s*(-?\d*\.?\d+)\s*\/\s*(-?\d*\.?\d+)\s*\)$/.exec(s);
  if (m) return round(Number.parseFloat(m[1] as string) / Number.parseFloat(m[2] as string));
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`unsupported ratio: ${css}`);
  return n;
}
