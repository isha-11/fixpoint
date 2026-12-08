import { GRADER_IDS, type GradeReport, type GraderResult } from "@fixpoint/graders";
import { describe, expect, it } from "vitest";
import { checkFixture, type Fixture, loadFixtures, resolvePath } from "../src/fixtures.js";
import { FIXTURES_DIR } from "../src/paths.js";

const result = (
  grader: GraderResult["grader"],
  over: Partial<GraderResult> = {},
): GraderResult => ({
  grader,
  applicable: true,
  pass: true,
  score: 1,
  details: {},
  durationMs: 0,
  ...over,
});

const report = (
  over: Partial<GradeReport> = {},
  results: Partial<Record<string, Partial<GraderResult>>> = {},
): GradeReport => ({
  caseId: "x",
  datasetVersion: "fixtures",
  graderVersion: "1.0.0+harness.0.2.0",
  results: GRADER_IDS.map((g) => result(g, results[g])),
  composite: 1,
  screenshotPath: "",
  weights: { visual: 0.35, a11y: 0.25, tokens: 0.2, components: 0.2 },
  ...over,
});

const fixture = (id: string, expect: Fixture["expectation"]["expect"] = {}): Fixture => {
  const [group, polarity] = id.split("/") as [Fixture["group"], Fixture["polarity"]];
  return { id, group, polarity, tsxPath: "", tsx: "", expectation: { description: "d", expect } };
};

describe("checkFixture", () => {
  it("derives pass/fail from the folder for grader fixtures", () => {
    expect(checkFixture(fixture("a11y/good/x"), report())).toEqual([]);
    expect(checkFixture(fixture("a11y/bad/x"), report())).toEqual([
      "a11y.pass expected false, got true",
    ]);
  });

  it("applies the reference bar to composite fixtures", () => {
    expect(checkFixture(fixture("composite/good/x"), report({ composite: 0.94 }))).toHaveLength(1);
    expect(checkFixture(fixture("composite/bad/x"), report({ composite: 0.95 }))).toHaveLength(1);
    expect(checkFixture(fixture("composite/bad/x"), report({ composite: 0.5 }))).toEqual([]);
  });

  it("has no default expectation for limits fixtures", () => {
    const f = fixture("composite/limits/x", { composite: { min: 0.95 } });
    expect(checkFixture(f, report({ composite: 0.96 }))).toEqual([]);
    expect(checkFixture(f, report({ composite: 0.9 }))).toHaveLength(1);
  });

  it("checks scores, applicability, gates and detail paths", () => {
    const f = fixture("tokens/good/x", {
      graders: { tokens: { applicable: false, score: null } },
      gatedBy: null,
      checks: [
        { path: "a11y.details.violations[].id", op: "includes", value: "label" },
        { path: "render.details.networkAttempts.length", op: ">=", value: 1 },
      ],
    });
    const failures = checkFixture(
      f,
      report({ gatedBy: "content" }, { tokens: { applicable: true, score: 0.5 } }),
    );
    expect(failures).toEqual([
      "tokens.applicable expected false, got true",
      "tokens.score expected null, got 0.5",
      'gatedBy expected null, got "content"',
      'a11y.details.violations[].id includes "label" (actual [])',
      "render.details.networkAttempts.length >= 1 (actual undefined)",
    ]);
  });
});

describe("resolvePath", () => {
  it("maps over arrays and reads report fields", () => {
    const r = report({}, { a11y: { details: { violations: [{ id: "a" }, { id: "b" }] } } });
    expect(resolvePath(r, "a11y.details.violations[].id")).toEqual(["a", "b"]);
    expect(resolvePath(r, "a11y.details.violations.length")).toBe(2);
    expect(resolvePath(r, "report.weights.visual")).toBe(0.35);
  });
});

describe("evals/fixtures", () => {
  it("has ≥ 3 good and ≥ 3 bad fixtures per grader and composite, each with valid expectations", () => {
    const { fixtures, problems } = loadFixtures(FIXTURES_DIR);
    expect(problems).toEqual([]);
    for (const group of [...GRADER_IDS, "composite"]) {
      for (const polarity of ["good", "bad"]) {
        const n = fixtures.filter((f) => f.group === group && f.polarity === polarity).length;
        expect(n, `${group}/${polarity}`).toBeGreaterThanOrEqual(3);
      }
    }
    const ids = fixtures.map((f) => f.id);
    for (const required of [
      "composite/bad/empty",
      "composite/bad/lorem-div",
      "composite/good/no-components",
    ]) {
      expect(ids).toContain(required);
    }
  });
});
