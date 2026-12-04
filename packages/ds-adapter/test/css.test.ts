import { describe, expect, it } from "vitest";
import {
  oklchToHex,
  parseCssColor,
  parseCssFontFamily,
  parseCssLength,
  parseCssRatio,
  parseCssShadow,
  splitTopLevel,
} from "../src/dtcg/css.js";

describe("oklchToHex", () => {
  // Tailwind v4 defines its palette in OKLCH, converted from the v3 hex palette, so the round
  // trip must land on the v3 hex values (neutral-950/900/500/200, red-600).
  it.each([
    [1, 0, 0, "#ffffff"],
    [0, 0, 0, "#000000"],
    [0.145, 0, 0, "#0a0a0a"],
    [0.205, 0, 0, "#171717"],
    [0.556, 0, 0, "#737373"],
    [0.922, 0, 0, "#e5e5e5"],
    [0.577, 0.245, 27.325, "#e7000b"],
  ])("oklch(%s %s %s) → %s", (l, c, h, hex) => {
    expect(oklchToHex(l, c, h)).toBe(hex);
  });
});

describe("parseCssColor", () => {
  it("parses oklch with a percentage alpha", () => {
    expect(parseCssColor("oklch(1 0 0 / 10%)")).toEqual({
      colorSpace: "oklch",
      components: [1, 0, 0],
      alpha: 0.1,
      hex: "#ffffff",
    });
  });
  it("parses oklch with a percentage lightness", () => {
    expect(parseCssColor("oklch(57.7% 0.245 27.325)").components).toEqual([0.577, 0.245, 27.325]);
  });
  it("parses space-separated rgb with alpha", () => {
    expect(parseCssColor("rgb(0 0 0 / 0.05)")).toEqual({
      colorSpace: "srgb",
      components: [0, 0, 0],
      alpha: 0.05,
      hex: "#000000",
    });
  });
  it("parses 6-digit hex", () => {
    expect(parseCssColor("#FF0000")).toEqual({
      colorSpace: "srgb",
      components: [1, 0, 0],
      hex: "#ff0000",
    });
  });
  it("rejects unsupported syntax", () => {
    expect(() => parseCssColor("hsl(0 0% 0%)")).toThrow(/unsupported/);
  });
});

describe("lengths, shadows, fonts, ratios", () => {
  it("parses lengths", () => {
    expect(parseCssLength("0")).toEqual({ value: 0, unit: "px" });
    expect(parseCssLength("0.625rem")).toEqual({ value: 0.625, unit: "rem" });
    expect(parseCssLength("-1px")).toEqual({ value: -1, unit: "px" });
    expect(() => parseCssLength("1em")).toThrow();
  });

  it("parses multi-layer and inset shadows", () => {
    const layers = parseCssShadow("0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)");
    expect(layers).toHaveLength(2);
    expect(layers[1]).toMatchObject({
      offsetX: { value: 0, unit: "px" },
      offsetY: { value: 1, unit: "px" },
      blur: { value: 2, unit: "px" },
      spread: { value: -1, unit: "px" },
    });
    const [inset] = parseCssShadow("inset 0 2px 4px 0 rgb(0 0 0 / 0.05)");
    expect(inset?.inset).toBe(true);
    const [short] = parseCssShadow("0 1px rgb(0 0 0 / 0.05)");
    expect(short?.blur).toEqual({ value: 0, unit: "px" });
  });

  it("parses font-family lists with quotes", () => {
    expect(parseCssFontFamily("ui-sans-serif, 'Segoe UI', \"Noto Sans\", sans-serif")).toEqual([
      "ui-sans-serif",
      "Segoe UI",
      "Noto Sans",
      "sans-serif",
    ]);
  });

  it("evaluates line-height ratios", () => {
    expect(parseCssRatio("calc(1.25 / 0.875)")).toBe(1.4286);
    expect(parseCssRatio("1")).toBe(1);
  });

  it("splits only at the top level", () => {
    expect(splitTopLevel("a(b, c), d", ",")).toEqual(["a(b, c)", "d"]);
  });
});
