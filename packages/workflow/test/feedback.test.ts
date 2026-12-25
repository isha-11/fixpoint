import type { GradeReport, GraderId, GraderResult } from "@fixpoint/graders";
import { describe, expect, it } from "vitest";
import { formatGradeFeedback } from "../src/feedback.js";

function makeResult(grader: GraderId, overrides: Partial<GraderResult> = {}): GraderResult {
  const applicable = overrides.applicable ?? true;
  return {
    grader,
    applicable,
    pass: overrides.pass ?? true,
    score: overrides.score !== undefined ? overrides.score : applicable ? 1 : null,
    details: overrides.details ?? {},
    durationMs: overrides.durationMs ?? 10,
  };
}

function makeReport(
  overrides: Partial<Omit<GradeReport, "results">> & {
    byGrader?: Partial<Record<GraderId, Partial<GraderResult>>>;
  } = {},
): GradeReport {
  const { byGrader = {}, ...rest } = overrides;
  const order: GraderId[] = ["compile", "render", "a11y", "visual", "tokens", "components"];
  return {
    caseId: "test-case",
    datasetVersion: "test",
    graderVersion: "0.1.0",
    composite: 1,
    screenshotPath: "",
    weights: { visual: 0.25, a11y: 0.25, tokens: 0.25, components: 0.25 },
    ...rest,
    results: order.map((id) => makeResult(id, byGrader[id])),
  };
}

describe("formatGradeFeedback", () => {
  it("reports all checks passed when no issues exist", () => {
    const report = makeReport({
      byGrader: {
        visual: { applicable: false, score: null, pass: true },
      },
    });
    const out = formatGradeFeedback(report);
    expect(out).toContain("Composite score: 1.000");
    expect(out).toContain("All graders passed with no issues.");
  });

  it("formats compile disallowed imports and TypeScript diagnostics", () => {
    const report = makeReport({
      composite: 0,
      gatedBy: "compile",
      byGrader: {
        compile: {
          pass: false,
          score: 0,
          details: {
            disallowedImports: [{ specifier: "node:fs", line: 1, kind: "import" }],
            diagnostics: [
              {
                file: "candidate.tsx",
                line: 5,
                column: 12,
                code: "TS2322",
                message: "Type 'number' is not assignable to type 'string'.",
              },
            ],
          },
        },
        visual: { applicable: false, score: null, pass: true },
      },
    });

    const out = formatGradeFeedback(report);
    expect(out).toContain("Gated by: compile");
    expect(out).toContain('Line 1: disallowed import "node:fs"');
    expect(out).toContain("Line 5:12 [TS2322]: Type 'number' is not assignable to type 'string'.");
  });

  it("formats render errors and content gate explanation", () => {
    const renderFail = makeReport({
      composite: 0,
      gatedBy: "render",
      byGrader: {
        render: {
          pass: false,
          score: 0,
          details: {
            error: "Build failed",
            buildErrors: ["Unexpected token"],
            pageErrors: [{ message: "ReferenceError: foo is not defined" }],
            consoleErrors: [
              { type: "error", text: "Each child in a list should have a unique key" },
            ],
          },
        },
        visual: { applicable: false, score: null, pass: true },
      },
    });

    const renderOut = formatGradeFeedback(renderFail);
    expect(renderOut).toContain("Gated by: render");
    expect(renderOut).toContain("Render error: Build failed");
    expect(renderOut).toContain("Build error: Unexpected token");
    expect(renderOut).toContain("Runtime page error: ReferenceError: foo is not defined");
    expect(renderOut).toContain("Console error: Each child in a list should have a unique key");

    const contentFail = makeReport({
      composite: 0,
      gatedBy: "content",
      byGrader: {
        visual: { applicable: false, score: null, pass: true },
      },
    });
    const contentOut = formatGradeFeedback(contentFail);
    expect(contentOut).toContain("Gated by: content");
    expect(contentOut).toContain("no visible text and no interactive elements");
  });

  it("formats a11y violations, raw component elements, hardcoded tokens, and visual score", () => {
    const report = makeReport({
      composite: 0.62,
      byGrader: {
        a11y: {
          pass: false,
          score: 0.7,
          details: {
            violations: [
              {
                id: "color-contrast",
                impact: "serious",
                help: "Elements must meet minimum color contrast ratio thresholds",
                nodes: 2,
                targets: ["button.submit", "span.hint"],
              },
            ],
          },
        },
        components: {
          pass: false,
          score: 0.5,
          details: {
            rawElements: [{ tag: "button", suggested: "Button", line: 12 }],
          },
        },
        tokens: {
          pass: false,
          score: 0.6,
          details: {
            hardcodedValues: [
              { source: "class", value: "bg-[#ff0000]", kind: "color", line: 12 },
              { source: "style", value: "padding: 13px", kind: "space", line: 14 },
            ],
          },
        },
        visual: {
          pass: false,
          score: 0.712,
          details: {
            ssim: 0.712,
            size: { w: 1280, h: 800 },
            sizeMismatch: { candidate: { w: 800, h: 600 } },
          },
        },
      },
    });

    const out = formatGradeFeedback(report);
    expect(out).toContain("Composite score: 0.620");
    expect(out).toContain(
      "[serious] color-contrast: Elements must meet minimum color contrast ratio thresholds (targets: button.submit, span.hint)",
    );
    expect(out).toContain("Line 12: replace raw <button> with Button");
    expect(out).toContain('Line 12 (class, color): replace hardcoded "bg-[#ff0000]"');
    expect(out).toContain('Line 14 (style, space): replace hardcoded "padding: 13px"');
    expect(out).toContain("Visual Similarity (SSIM: 0.712, below target)");
    expect(out).toContain("Size mismatch: rendered 800x600 vs target 1280x800.");
  });
});
