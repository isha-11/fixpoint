import { describe, expect, it } from "vitest";
import { validateDtcg } from "../src/dtcg/validate.js";

const errorsOf = (file: unknown) => validateDtcg(file).errors.map((e) => `${e.path}: ${e.message}`);

const color = (components: (number | "none")[], colorSpace = "srgb") => ({
  colorSpace,
  components,
});
const dim = (value: number, unit = "px") => ({ value, unit });

describe("validateDtcg — valid documents", () => {
  it("accepts the spec's color example (Color Module)", () => {
    const r = validateDtcg({
      "Hot pink": {
        $type: "color",
        $value: { colorSpace: "srgb", components: [1, 0, 1], alpha: 1, hex: "#ff00ff" },
      },
    });
    expect(r.errors).toEqual([]);
    expect(r.tokensByType).toEqual({ color: 1 });
  });

  it("accepts the spec's dimension example (§8.2)", () => {
    const r = validateDtcg({
      "spacing-stack-1": { $value: { value: 0.5, unit: "rem" }, $type: "dimension" },
    });
    expect(r.valid).toBe(true);
  });

  it("inherits $type from the nearest group and from alias targets", () => {
    const r = validateDtcg({
      base: { $type: "color", blue: { $value: color([0, 0, 1]) } },
      semantic: { link: { $value: "{base.blue}" } },
    });
    expect(r.errors).toEqual([]);
    expect(r.tokensByType).toEqual({ color: 2 });
  });

  it("accepts every type with a well-formed value", () => {
    const r = validateDtcg({
      c: { $type: "color", $value: color([0.5, 0.1, 200], "oklch") },
      d: { $type: "dimension", $value: dim(0) },
      ff: { $type: "fontFamily", $value: ["Inter", "sans-serif"] },
      fw: { $type: "fontWeight", $value: "semi-bold" },
      fw2: { $type: "fontWeight", $value: 650 },
      du: { $type: "duration", $value: { value: 200, unit: "ms" } },
      cb: { $type: "cubicBezier", $value: [0.4, -2, 0.2, 3] },
      n: { $type: "number", $value: 1.5 },
      ss: { $type: "strokeStyle", $value: "dashed" },
      ss2: { $type: "strokeStyle", $value: { dashArray: [dim(2), "{d}"], lineCap: "round" } },
      b: { $type: "border", $value: { color: "{c}", width: dim(1), style: "solid" } },
      t: {
        $type: "transition",
        $value: { duration: "{du}", delay: { value: 0, unit: "s" }, timingFunction: "{cb}" },
      },
      sh: {
        $type: "shadow",
        $value: [
          { color: "{c}", offsetX: dim(0), offsetY: dim(1), blur: dim(2), spread: dim(0) },
          {
            color: "{c}",
            offsetX: dim(0),
            offsetY: dim(1),
            blur: dim(2),
            spread: dim(0),
            inset: true,
          },
        ],
      },
      g: {
        $type: "gradient",
        $value: [
          { color: "{c}", position: 0 },
          { color: color([1, 1, 1]), position: 1 },
        ],
      },
      ty: {
        $type: "typography",
        $value: {
          fontFamily: "{ff}",
          fontSize: dim(1, "rem"),
          fontWeight: 400,
          letterSpacing: dim(0),
          lineHeight: 1.5,
        },
      },
    });
    expect(r.errors).toEqual([]);
    expect(r.tokenCount).toBe(15);
  });

  it("accepts $root tokens, none components, $deprecated and $extensions", () => {
    const r = validateDtcg({
      accent: {
        $type: "color",
        $deprecated: "use brand",
        $root: { $value: color(["none", 0, 100], "hsl") },
        light: { $value: color([1, 1, 1]), $extensions: { "org.example.tool": 42 } },
      },
      alias: { $value: "{accent.$root}" },
    });
    expect(r.errors).toEqual([]);
  });

  it("resolves JSON Pointer $ref objects inside values", () => {
    const r = validateDtcg({
      blue: { $type: "color", $value: color([0, 0, 1]) },
      mixed: {
        $type: "color",
        $value: { colorSpace: "srgb", components: [{ $ref: "#/blue/$value/components/2" }, 0, 0] },
      },
    });
    expect(r.errors).toEqual([]);
  });
});

describe("validateDtcg — invalid documents", () => {
  const cases: [string, unknown, RegExp][] = [
    ["non-object root", [], /root group/],
    [
      "token with children",
      { a: { $type: "number", $value: 1, b: { $value: 2 } } },
      /must not contain child/,
    ],
    ["name with a dot", { "a.b": { $type: "number", $value: 1 } }, /must not contain/],
    ["name with braces", { "{a}": { $type: "number", $value: 1 } }, /must not contain/],
    ["unknown $-property on a group", { $foo: 1 }, /unknown group property \$foo/],
    [
      "unknown $-property on a token",
      { a: { $type: "number", $value: 1, $ref: "x" } },
      /unknown token property/,
    ],
    ["unknown $type", { a: { $type: "colour", $value: 1 } }, /unknown \$type/],
    ["undeterminable type", { a: { $value: 1 } }, /type cannot be determined/],
    [
      "dimension in em",
      { a: { $type: "dimension", $value: dim(1, "em") } },
      /unit must be one of px, rem/,
    ],
    ["dimension 0 without unit", { a: { $type: "dimension", $value: { value: 0 } } }, /unit/],
    ["dimension as a string", { a: { $type: "dimension", $value: "4px" } }, /must be an object/],
    [
      "oklch L on a 0–100 scale",
      { a: { $type: "color", $value: color([50, 0.1, 10], "oklch") } },
      /out of range/,
    ],
    [
      "hue = 360",
      { a: { $type: "color", $value: color([0.5, 0.1, 360], "oklch") } },
      /out of range/,
    ],
    [
      "unknown color space",
      { a: { $type: "color", $value: color([1, 1, 1], "rgb") } },
      /unknown colorSpace/,
    ],
    ["2 components", { a: { $type: "color", $value: color([1, 1]) } }, /3 entries/],
    [
      "3-digit hex",
      { a: { $type: "color", $value: { ...color([1, 1, 1]), hex: "#fff" } } },
      /6-digit/,
    ],
    ["alpha > 1", { a: { $type: "color", $value: { ...color([1, 1, 1]), alpha: 2 } } }, /alpha/],
    ["CSS string color", { a: { $type: "color", $value: "#ff0000" } }, /must be an object/],
    ["unresolved alias", { a: { $type: "color", $value: "{nope}" } }, /unresolved reference/],
    [
      "alias to a group",
      { g: { $type: "number", x: { $value: 1 } }, a: { $type: "number", $value: "{g}" } },
      /targets a group/,
    ],
    [
      "alias of the wrong type",
      { n: { $type: "number", $value: 1 }, a: { $type: "color", $value: "{n}" } },
      /has type number, expected color/,
    ],
    [
      "circular aliases with explicit types",
      { a: { $type: "number", $value: "{b}" }, b: { $type: "number", $value: "{a}" } },
      /circular reference/,
    ],
    [
      "shadow missing spread",
      {
        a: {
          $type: "shadow",
          $value: { color: color([0, 0, 0]), offsetX: dim(0), offsetY: dim(1), blur: dim(2) },
        },
      },
      /missing required property spread/,
    ],
    ["empty shadow array", { a: { $type: "shadow", $value: [] } }, /must not be empty/],
    [
      "fontWeight alias in wrong case",
      { a: { $type: "fontWeight", $value: "Bold" } },
      /fontWeight/,
    ],
    ["fontWeight 0", { a: { $type: "fontWeight", $value: 0 } }, /fontWeight/],
    [
      "cubicBezier x > 1",
      { a: { $type: "cubicBezier", $value: [1.2, 0, 0.5, 1] } },
      /x coordinates/,
    ],
    [
      "typography missing lineHeight",
      {
        a: {
          $type: "typography",
          $value: { fontFamily: "A", fontSize: dim(1), fontWeight: 400, letterSpacing: dim(0) },
        },
      },
      /lineHeight/,
    ],
    [
      "unresolved JSON Pointer",
      { a: { $type: "number", $value: { $ref: "#/missing" } } },
      /JSON Pointer/,
    ],
    [
      "$extends (unsupported)",
      { g: { $extends: "{other}" }, other: {} },
      /\$extends is not supported/,
    ],
    [
      "$root that is a group",
      { g: { $root: { x: { $type: "number", $value: 1 } } } },
      /\$root must be a token/,
    ],
  ];

  it.each(cases)("rejects %s", (_name, file, pattern) => {
    const errors = errorsOf(file);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join("\n")).toMatch(pattern);
  });

  it("warns on names that differ only by case", () => {
    const r = validateDtcg({
      A: { $type: "number", $value: 1 },
      a: { $type: "number", $value: 2 },
    });
    expect(r.valid).toBe(true);
    expect(r.warnings.map((w) => w.message).join()).toMatch(/differs only by case/);
  });
});
