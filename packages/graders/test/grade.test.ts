/**
 * End-to-end grading in local mode (host Chromium, no container) plus the real `tsc`.
 * The Docker path is exercised by `pnpm bench:validate`, which is the M3 acceptance check.
 */
import { describe, expect, it } from "vitest";
import { createGrader, GradeReportSchema, grade } from "../src/index.js";

const grader = await createGrader({ render: { mode: "local" } });
const viewport = { w: 800, h: 600 };

describe("grade (local)", () => {
  it("grades a DS screen and returns a schema-valid report", async () => {
    const tsx = `import { Button } from "@/components/ui/button";
      export default function A() {
        return <main className="p-8"><h1 className="text-2xl font-semibold">Hi</h1><Button>Go</Button></main>;
      }`;
    const { report, screenshot } = await grade(grader, {
      caseId: "t-1",
      datasetVersion: "test",
      tsx,
      viewport,
      screenshotPath: "t-1.png",
    });
    expect(GradeReportSchema.parse(report)).toEqual(report);
    expect(report.results.map((r) => [r.grader, r.pass])).toEqual([
      ["compile", true],
      ["render", true],
      ["a11y", true],
      ["visual", true],
      ["tokens", true],
      ["components", true],
    ]);
    // No reference: visual is not applicable and its weight is redistributed.
    expect(report.weights.visual).toBe(0);
    expect(report.composite).toBe(1);
    expect(screenshot?.length).toBeGreaterThan(0);
  });

  it("gates a type error on compile even though it renders", async () => {
    const { report } = await grade(grader, {
      caseId: "t-2",
      datasetVersion: "test",
      tsx: `export default function A() { const n: number = "x"; return <p>{n}</p>; }`,
      viewport,
      screenshotPath: "",
    });
    expect(report.results.find((r) => r.grader === "render")?.pass).toBe(true);
    expect(report).toMatchObject({ composite: 0, gatedBy: "compile" });
  });

  it("refuses disallowed imports without running tsc", async () => {
    const { report } = await grade(grader, {
      caseId: "t-3",
      datasetVersion: "test",
      tsx: `/// <reference path="../../secret.d.ts" />\nexport default () => <p>x</p>;`,
      viewport,
      screenshotPath: "",
    });
    const compile = report.results.find((r) => r.grader === "compile");
    expect(compile?.pass).toBe(false);
    expect(compile?.details.disallowedImports).toEqual([
      { specifier: "../../secret.d.ts", line: 1, kind: "triple-slash" },
    ]);
  });
});
