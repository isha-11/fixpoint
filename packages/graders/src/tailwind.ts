/**
 * Maps one Tailwind v4 class to the styling value the tokens grader checks: `{ kind, raw }` for
 * `DesignSystemAdapter.isTokenValue`, or null when the class sets nothing token-relevant
 * (layout, display, alignment, widths of borders and rings, …).
 */
import type { TokenValueKind } from "@fixpoint/ds-adapter";

export interface StylingValue {
  kind: TokenValueKind;
  raw: string;
}

const SIDES = ["x", "y", "t", "r", "b", "l", "s", "e"];
const CORNERS = ["t", "r", "b", "l", "s", "e", "tl", "tr", "br", "bl", "ss", "se", "es", "ee"];

const COLOR_PREFIXES = [
  "bg",
  "text",
  "border",
  ...SIDES.map((s) => `border-${s}`),
  "ring",
  "ring-offset",
  "inset-ring",
  "outline",
  "divide",
  "fill",
  "stroke",
  "from",
  "via",
  "to",
  "accent",
  "caret",
  "decoration",
  "placeholder",
  "shadow",
  "inset-shadow",
];
const SPACE_PREFIXES = [
  ..."p px py pt pr pb pl ps pe m mx my mt mr mb ml ms me".split(" "),
  ..."gap gap-x gap-y space-x space-y inset inset-x inset-y top right bottom left start end".split(
    " ",
  ),
  ..."w h size min-w min-h max-w max-h basis translate-x translate-y indent".split(" "),
  ..."scroll-m scroll-mx scroll-my scroll-mt scroll-mr scroll-mb scroll-ml".split(" "),
  ..."scroll-p scroll-px scroll-py scroll-pt scroll-pr scroll-pb scroll-pl".split(" "),
];
const RADIUS_PREFIXES = ["rounded", ...CORNERS.map((c) => `rounded-${c}`)];
const FONT_PREFIXES = ["font", "leading", "tracking"];

type Family = "color" | "space" | "radius" | "font";
const PREFIXES: [string, Family][] = [
  ...COLOR_PREFIXES.map((p): [string, Family] => [p, "color"]),
  ...SPACE_PREFIXES.map((p): [string, Family] => [p, "space"]),
  ...RADIUS_PREFIXES.map((p): [string, Family] => [p, "radius"]),
  ...FONT_PREFIXES.map((p): [string, Family] => [p, "font"]),
].sort((a, b) => b[0].length - a[0].length);

const FONT_SIZES = new Set("xs sm base lg xl 2xl 3xl 4xl 5xl 6xl 7xl 8xl 9xl".split(" "));
const SHADOW_SIZES = new Set(["", "2xs", "xs", "sm", "md", "lg", "xl", "2xl", "inner", "none"]);
/** Container-scale and keyword sizes for width utilities; theme values, but not spacing. */
const CONTAINER_SIZES = /^(3xs|2xs|xs|sm|md|lg|xl|[2-7]xl|prose|none|screen-.+)$/;

/** Non-color values of color-family prefixes (style keywords and widths). */
const NOT_COLOR: Record<string, RegExp> = {
  bg: /^(none|fixed|local|scroll|auto|cover|contain|center|top|bottom|left|right|(left|right|top|bottom)-(top|bottom|left|right)|repeat.*|no-repeat|clip-.+|origin-.+|blend-.+|linear-.+|radial.*|conic.*|gradient-.+|size-.+|position-.+|\[(url|image|length|position|size|linear-gradient|radial-gradient|conic-gradient).*)$/,
  text: /^(left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|shadow.*)$/,
  border: /^(|\d+|solid|dashed|dotted|double|hidden|none|collapse|separate|spacing.*)$/,
  ring: /^(|\d+|inset)$/,
  "ring-offset": /^(|\d+)$/,
  "inset-ring": /^(|\d+)$/,
  outline: /^(|\d+|none|hidden|solid|dashed|dotted|double|offset-.+)$/,
  divide: /^(x|y|x-.+|y-.+|solid|dashed|dotted|double|none|reverse)$/,
  fill: /^none$/,
  stroke: /^(none|\d+)$/,
  from: /^\d+%$/,
  via: /^\d+%$/,
  to: /^\d+%$/,
  accent: /^auto$/,
  caret: /^auto$/,
  decoration: /^(solid|double|dotted|dashed|wavy|auto|from-font|clone|slice|\d+)$/,
};

const LENGTH = /^\[(length:)?-?[\d.]+(px|rem|em|%|vh|vw|ch|ex|pt)\]$/;
const COLOR_LITERAL = /^\[(color:)?(#|rgb|hsl|oklch|oklab|lab|lch|hwb|color\(|var\()/;

/** The utility part of a class: variants (`md:`, `hover:`, `[&>svg]:`) and `!` removed. */
export function utilityOf(cls: string): string {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < cls.length; i++) {
    const c = cls[i];
    if (c === "[" || c === "(") depth++;
    else if (c === "]" || c === ")") depth--;
    else if (c === ":" && depth === 0) start = i + 1;
  }
  let u = cls.slice(start);
  if (u.startsWith("!")) u = u.slice(1);
  if (u.endsWith("!")) u = u.slice(0, -1);
  if (u.startsWith("-")) u = u.slice(1);
  return u;
}

function borderSide(prefix: string): boolean {
  return prefix.startsWith("border-");
}

export function classifyClass(cls: string): StylingValue | null {
  const u = utilityOf(cls);
  if (!u) return null;
  for (const [prefix, family] of PREFIXES) {
    let value: string;
    if (u === prefix) value = "";
    else if (u.startsWith(`${prefix}-`)) value = u.slice(prefix.length + 1);
    else continue;

    switch (family) {
      case "color": {
        const notColor = NOT_COLOR[borderSide(prefix) ? "border" : prefix];
        if (notColor?.test(value)) {
          // Arbitrary border/ring widths are hardcoded lengths.
          return LENGTH.test(value) ? { kind: "space", raw: value } : null;
        }
        if (prefix === "text") {
          const size = value.replace(/\/.+$/, "");
          if (FONT_SIZES.has(size)) return { kind: "font", raw: size };
          if (LENGTH.test(value) || /^\[length:/.test(value)) return { kind: "font", raw: value };
        }
        if (prefix === "shadow" || prefix === "inset-shadow") {
          if (SHADOW_SIZES.has(value)) return { kind: "shadow", raw: value };
          if (/^\[/.test(value) && !COLOR_LITERAL.test(value))
            return { kind: "shadow", raw: value };
        }
        if (value === "") return null;
        if (LENGTH.test(value)) return { kind: "space", raw: value };
        return { kind: "color", raw: value };
      }
      case "space": {
        if (value === "" || value === "reverse") return null;
        if (
          /^(w|h|min-w|min-h|max-w|max-h|basis|size)$/.test(prefix) &&
          CONTAINER_SIZES.test(value)
        )
          return null;
        return { kind: "space", raw: value };
      }
      case "radius":
        return { kind: "radius", raw: value };
      case "font": {
        if (prefix === "font" && /^(stretch|features|variant|smoothing|synthesis).*/.test(value))
          return null;
        return { kind: "font", raw: value };
      }
    }
  }
  // Arbitrary property: `[color:red]`, `[padding:12px]`.
  const prop = /^\[([a-z-]+):(.+)\]$/.exec(u);
  if (prop?.[1] && prop[2]) {
    const camel = prop[1].replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    const kind = styleKind(camel);
    if (kind) return { kind, raw: `[${prop[2]}]` };
  }
  return null;
}

const COLOR_PROPS =
  /^(color|background|backgroundColor|border(Top|Right|Bottom|Left|Block|Inline)?Color|outlineColor|fill|stroke|caretColor|accentColor|textDecorationColor|columnRuleColor)$/;
const SPACE_PROPS =
  /^(padding|margin)(Top|Right|Bottom|Left|Block|Inline|BlockStart|BlockEnd|InlineStart|InlineEnd)?$|^(gap|rowGap|columnGap|top|right|bottom|left|inset|width|height|minWidth|minHeight|maxWidth|maxHeight|flexBasis)$/;
const RADIUS_PROPS =
  /^border(TopLeft|TopRight|BottomLeft|BottomRight|StartStart|StartEnd|EndStart|EndEnd)?Radius$/;
const FONT_PROPS = /^(fontSize|fontFamily|fontWeight|lineHeight|letterSpacing)$/;

export function styleKind(property: string): TokenValueKind | null {
  if (COLOR_PROPS.test(property)) return "color";
  if (SPACE_PROPS.test(property)) return "space";
  if (RADIUS_PROPS.test(property)) return "radius";
  if (FONT_PROPS.test(property)) return "font";
  if (property === "boxShadow") return "shadow";
  return null;
}

/**
 * A `style` prop value the tokens grader counts, or null. Colors, shadows and font families
 * always count; other kinds count when they reference a variable or carry a length
 * (`12px`, `1.5rem`), so layout values like `100%` or `auto` are ignored. Numbers count
 * (React appends `px` to most), except 0.
 *
 * `raw` is passed as an arbitrary value (`[…]`) so `isTokenValue` reads it as CSS, not as a
 * utility suffix: `padding: 12` is 12px, not spacing step 12. Only `var(--token)` passes.
 */
export function classifyStyle(property: string, value: string | number): StylingValue | null {
  const kind = styleKind(property);
  if (!kind) return null;
  const arbitrary = (s: string) => `[${s.replaceAll(" ", "_")}]`;
  if (typeof value === "number")
    return value === 0 ? null : { kind, raw: arbitrary(String(value)) };
  const v = value.trim();
  if (!v) return null;
  const counted =
    kind === "color" ||
    kind === "shadow" ||
    property === "fontFamily" ||
    /var\(--/.test(v) ||
    /-?\d*\.?\d+(px|rem|em)\b/.test(v) ||
    (property === "fontWeight" && /^\d+$/.test(v));
  return counted ? { kind, raw: arbitrary(v) } : null;
}
