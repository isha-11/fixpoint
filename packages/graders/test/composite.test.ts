import type { RenderOutput } from "@fixpoint/render-harness";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import {
  composite,
  effectiveWeights,
  fitTo,
  GRADER_VERSION,
  GradeReportSchema,
  type GraderResult,
  gradeA11y,
  gradeRender,
  gradeVisual,
  isBlockedRequestNoise,
  parseTscOutput,
} from "../src/index.js";

const r = (grader: GraderResult["grader"], score: number | null, pass = true): GraderResult => ({
  grader,
  applicable: score !== null,
  pass,
  score,
  details: {},
  durationMs: 0,
});
const all = (o: Partial<Record<GraderResult["grader"], number | null>> = {}) => [
  r("compile", 1),
  r("render", 1),
  r("a11y", o.a11y ?? 1),
  r("visual", o.visual === undefined ? 1 : o.visual),
  r("tokens", o.tokens === undefined ? 1 : o.tokens),
  r("components", o.components === undefined ? 1 : o.components),
];
const content = { ok: true as const, visibleTextLength: 10, interactiveCount: 0 };

describe("composite (A1 §4, ADR 0007)", () => {
  it("weights visual .35, a11y .25, tokens .2, components .2", () => {
    const c = composite(all({ visual: 0.5, a11y: 0.8, tokens: 0.5, components: 0 }), content);
    expect(c.composite).toBeCloseTo(0.35 * 0.5 + 0.25 * 0.8 + 0.2 * 0.5, 4);
    expect(c.weights).toEqual({ visual: 0.35, a11y: 0.25, tokens: 0.2, components: 0.2 });
  });

  it("drops a not-applicable grader's weight and renormalizes", () => {
    const w = effectiveWeights(all({ components: null }));
    expect(w.components).toBe(0);
    expect(w.visual + w.a11y + w.tokens).toBeCloseTo(1, 10);
    expect(w.visual).toBeCloseTo(0.35 / 0.8, 10);
    const c = composite(all({ components: null, visual: 1, a11y: 1, tokens: 1 }), content);
    expect(c.composite).toBe(1);
  });

  it("gates on compile, then render, then content", () => {
    const failing = (id: "compile" | "render") =>
      all().map((x) => (x.grader === id ? { ...x, pass: false, score: 0 } : x));
    expect(composite(failing("compile"), content)).toMatchObject({
      composite: 0,
      gatedBy: "compile",
    });
    expect(composite(failing("render"), content)).toMatchObject({
      composite: 0,
      gatedBy: "render",
    });
    const empty = { ok: true as const, visibleTextLength: 0, interactiveCount: 0 };
    expect(composite(all(), empty)).toMatchObject({ composite: 0, gatedBy: "content" });
    // An interactive element alone keeps the gate open; an unknown probe result does not close it.
    expect(
      composite(all(), { ok: true, visibleTextLength: 0, interactiveCount: 1 }).gatedBy,
    ).toBeUndefined();
    expect(composite(all(), { ok: false, error: "x" }).gatedBy).toBeUndefined();
  });

  it("produces reports the zod schema accepts, and rejects malformed ones", () => {
    const c = composite(all({ tokens: null }), content);
    const report = {
      caseId: "syn-0001",
      datasetVersion: "v0.1.0",
      graderVersion: GRADER_VERSION,
      results: all({ tokens: null }),
      composite: c.composite,
      screenshotPath: "x.png",
      weights: c.weights,
    };
    expect(GradeReportSchema.safeParse(report).success).toBe(true);
    expect(
      GradeReportSchema.safeParse({ ...report, results: report.results.slice(1) }).success,
    ).toBe(false);
    const badNull = report.results.map((x) =>
      x.grader === "tokens" ? { ...x, applicable: true } : x,
    );
    expect(GradeReportSchema.safeParse({ ...report, results: badNull }).success).toBe(false);
    expect(GRADER_VERSION).toMatch(/^1\.0\.0\+harness\.\d+\.\d+\.\d+$/);
  });
});

describe("a11y score", () => {
  const v = (id: string, impact: "minor" | "moderate" | "serious" | "critical" | null) => ({
    id,
    impact,
    tags: [],
    help: "",
    nodes: 3,
    targets: [],
  });
  const probe = (violations: ReturnType<typeof v>[]) => ({
    ok: true as const,
    engine: "4.14.1",
    tags: ["wcag2a"],
    violations,
    passes: 1,
    incomplete: 0,
    durationMs: 1,
  });
  it("is max(0, 1 − Σw/10) with one weight per violated rule", () => {
    expect(gradeA11y(probe([])).score).toBe(1);
    expect(gradeA11y(probe([v("region", "moderate"), v("x", null)]))).toMatchObject({
      score: 0.7,
      pass: true,
    });
    expect(
      gradeA11y(probe([v("label", "critical"), v("color-contrast", "serious")])),
    ).toMatchObject({
      score: 0.3,
      pass: false,
    });
    expect(
      gradeA11y(probe([v("a", "critical"), v("b", "critical"), v("c", "critical")])).score,
    ).toBe(0);
  });
  it("fails with score 0 when axe did not run", () => {
    expect(gradeA11y(undefined)).toMatchObject({ pass: false, score: 0 });
    expect(gradeA11y({ ok: false, error: "boom", durationMs: 1 }).details).toEqual({
      error: "boom",
    });
  });
});

describe("render grader", () => {
  const base: RenderOutput = {
    status: "ok",
    mounted: true,
    buildErrors: [],
    console: [],
    pageErrors: [],
    blockedRequests: [],
    viewport: { w: 1280, h: 800 },
    colorScheme: "light",
    timings: { totalMs: 10 },
    env: { harnessVersion: "0", mode: "local", node: "x", platform: "x", playwright: "x" },
  };
  it("ignores console errors that only report a blocked request", () => {
    const blocked = [{ url: "https://example.com/a.png", blockedBy: "csp" as const }];
    const csp = {
      type: "error",
      text: "Loading the image 'https://example.com/a.png' violates the following Content Security Policy directive: \"img-src 'self'\".",
    };
    expect(isBlockedRequestNoise(csp, blocked)).toBe(true);
    expect(
      isBlockedRequestNoise({ type: "error", text: "oops https://example.com/a.png" }, blocked),
    ).toBe(false);
    const g = gradeRender({ ...base, console: [csp], blockedRequests: blocked });
    expect(g.pass).toBe(true);
    expect(g.details).toMatchObject({ ignoredConsoleErrors: 1, networkAttempts: blocked });
  });
  it("fails on page errors, console errors, no mount and non-ok status", () => {
    expect(gradeRender({ ...base, pageErrors: [{ message: "x" }] }).pass).toBe(false);
    expect(gradeRender({ ...base, console: [{ type: "error", text: "x" }] }).pass).toBe(false);
    expect(gradeRender({ ...base, console: [{ type: "warning", text: "x" }] }).pass).toBe(true);
    expect(gradeRender({ ...base, mounted: false }).pass).toBe(false);
    expect(gradeRender({ ...base, status: "timeout" }).pass).toBe(false);
  });
});

describe("visual grader", () => {
  const png = (w: number, h: number, fill: (x: number, y: number) => number) => {
    const p = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const v = fill(x, y);
        p.data[i] = v;
        p.data[i + 1] = v;
        p.data[i + 2] = v;
        p.data[i + 3] = 255;
      }
    return PNG.sync.write(p);
  };
  const stripes = png(64, 64, (x) => (x % 8 < 4 ? 0 : 255));
  it("scores 1 for identical images and lower for different ones", () => {
    expect(gradeVisual(stripes, stripes).score).toBe(1);
    const flat = gradeVisual(
      png(64, 64, () => 255),
      stripes,
    );
    expect(flat.score).toBeLessThan(0.85);
    expect(flat.pass).toBe(false);
  });
  it("is not applicable without a reference and 0 without a candidate", () => {
    expect(gradeVisual(stripes, undefined)).toMatchObject({ applicable: false, score: null });
    expect(gradeVisual(undefined, stripes)).toMatchObject({ applicable: true, score: 0 });
  });
  it("pads or crops the candidate onto the reference size", () => {
    const img = { data: new Uint8ClampedArray(2 * 1 * 4).fill(0), width: 2, height: 1 };
    const out = fitTo(img, 3, 2);
    expect([out.width, out.height]).toEqual([3, 2]);
    expect(Array.from(out.data.slice(0, 4))).toEqual([0, 0, 0, 0]);
    expect(Array.from(out.data.slice(8, 12))).toEqual([255, 255, 255, 255]);
  });
});

describe("parseTscOutput", () => {
  it("parses diagnostics with continuation lines", () => {
    const out = [
      "candidate.tsx(4,9): error TS2322: Type 'string' is not assignable to type 'number'.",
      "C:/x/ui/button.tsx(1,2): error TS2307: Cannot find module 'cn'.",
      "  Try something.",
    ].join("\n");
    expect(parseTscOutput(out)).toEqual([
      {
        file: "candidate.tsx",
        line: 4,
        column: 9,
        code: "TS2322",
        message: "Type 'string' is not assignable to type 'number'.",
      },
      {
        file: "button.tsx",
        line: 1,
        column: 2,
        code: "TS2307",
        message: "Cannot find module 'cn'.\nTry something.",
      },
    ]);
  });
});
