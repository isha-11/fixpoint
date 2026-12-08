/**
 * Grader fixtures: `evals/fixtures/<grader|composite>/{good,bad}/<name>.tsx`, each with a
 * `<name>.json` expectation file. The folder sets the default expectation:
 *   - `<grader>/good` → that grader passes; `<grader>/bad` → it fails.
 *   - `composite/good` → composite ≥ 0.95 (the reference bar); `composite/bad` → composite < 0.95.
 * The JSON adds more specific expectations (scores, gates, rule ids, detail checks).
 *
 * `<group>/limits/` (optional) pins a known grader limitation: no default expectation, at least
 * one explicit one, not counted toward the ≥ 3 per folder. When a grader change alters the
 * behaviour, the fixture fails and the limitation has to be re-examined.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { GRADER_IDS, type GradeReport, GraderIdSchema } from "@fixpoint/graders";
import { z } from "zod";

export const FIXTURE_GROUPS = [...GRADER_IDS, "composite"] as const;
export type FixtureGroup = (typeof FIXTURE_GROUPS)[number];
export const MIN_PER_FOLDER = 3;
export const REFERENCE_BAR = 0.95;

const RangeSchema = z.union([
  z.number(),
  z.object({ min: z.number().optional(), max: z.number().optional() }).strict(),
]);

const CheckSchema = z
  .object({
    /** `<grader>.<path>`; `[]` maps over an array, e.g. `a11y.details.violations[].id`. */
    path: z.string(),
    op: z.enum(["==", ">=", "<=", ">", "<", "includes", "excludes"]),
    value: z.unknown(),
  })
  .strict();
export type Check = z.infer<typeof CheckSchema>;

export const ExpectationSchema = z
  .object({
    description: z.string().min(1),
    viewport: z.object({ w: z.number().int(), h: z.number().int() }).optional(),
    colorScheme: z.enum(["light", "dark"]).optional(),
    /** Reference TSX, relative to this file, rendered at the same viewport for the visual grader. */
    reference: z.string().optional(),
    expect: z
      .object({
        graders: z
          .partialRecord(
            GraderIdSchema,
            z
              .object({
                pass: z.boolean().optional(),
                applicable: z.boolean().optional(),
                score: RangeSchema.nullable().optional(),
              })
              .strict(),
          )
          .optional(),
        composite: RangeSchema.optional(),
        gatedBy: z.enum(["compile", "render", "content"]).nullable().optional(),
        checks: z.array(CheckSchema).optional(),
      })
      .strict()
      .default({}),
  })
  .strict();
export type Expectation = z.infer<typeof ExpectationSchema>;

export type Polarity = "good" | "bad" | "limits";

export interface Fixture {
  /** `<group>/<good|bad>/<name>` */
  id: string;
  group: FixtureGroup;
  polarity: Polarity;
  tsxPath: string;
  tsx: string;
  expectation: Expectation;
  referencePath?: string;
}

export interface FixtureSetProblem {
  where: string;
  problem: string;
}

/** Discover fixtures and report structural problems (missing JSON, too few per folder, …). */
export function loadFixtures(root: string): { fixtures: Fixture[]; problems: FixtureSetProblem[] } {
  const fixtures: Fixture[] = [];
  const problems: FixtureSetProblem[] = [];
  for (const group of FIXTURE_GROUPS) {
    for (const polarity of ["good", "bad", "limits"] as const) {
      const dir = join(root, group, polarity);
      const where = `${group}/${polarity}`;
      const tsxFiles = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".tsx")) : [];
      if (polarity !== "limits" && tsxFiles.length < MIN_PER_FOLDER) {
        problems.push({ where, problem: `${tsxFiles.length} fixtures, need ≥ ${MIN_PER_FOLDER}` });
      }
      for (const f of existsSync(dir) ? readdirSync(dir) : []) {
        if (f.endsWith(".json") && !tsxFiles.includes(f.replace(/\.json$/, ".tsx"))) {
          problems.push({ where: `${where}/${f}`, problem: "expectation without a .tsx" });
        }
      }
      for (const file of tsxFiles.sort()) {
        const name = basename(file, ".tsx");
        const id = `${where}/${name}`;
        const jsonPath = join(dir, `${name}.json`);
        if (!existsSync(jsonPath)) {
          problems.push({ where: id, problem: "missing expectation JSON" });
          continue;
        }
        const parsed = ExpectationSchema.safeParse(JSON.parse(readFileSync(jsonPath, "utf8")));
        if (!parsed.success) {
          problems.push({ where: id, problem: `invalid expectation: ${parsed.error.message}` });
          continue;
        }
        const e = parsed.data.expect;
        if (polarity === "limits" && !e.graders && e.composite === undefined && !e.checks) {
          problems.push({ where: id, problem: "a limits fixture needs an explicit expectation" });
          continue;
        }
        const tsxPath = join(dir, file);
        const referencePath = parsed.data.reference
          ? resolve(dirname(jsonPath), parsed.data.reference)
          : undefined;
        if (referencePath && !existsSync(referencePath)) {
          problems.push({ where: id, problem: `reference not found: ${parsed.data.reference}` });
          continue;
        }
        fixtures.push({
          id,
          group,
          polarity,
          tsxPath,
          tsx: readFileSync(tsxPath, "utf8"),
          expectation: parsed.data,
          ...(referencePath ? { referencePath } : {}),
        });
      }
    }
  }
  return { fixtures, problems };
}

function inRange(x: number | null | undefined, r: z.infer<typeof RangeSchema> | null): boolean {
  if (r === null) return x === null;
  if (x === null || x === undefined) return false;
  if (typeof r === "number") return Math.abs(x - r) < 1e-9;
  return (r.min === undefined || x >= r.min) && (r.max === undefined || x <= r.max);
}

const fmt = (v: unknown) => JSON.stringify(v);

/** Resolve `<grader>.<path>` against a report; `[]` maps over arrays. */
export function resolvePath(report: GradeReport, path: string): unknown {
  const [head, ...rest] = path.split(".");
  let values: unknown[] = [
    head === "report" ? report : report.results.find((r) => r.grader === head),
  ];
  let mapped = false;
  for (const seg of rest) {
    const isMap = seg.endsWith("[]");
    const key = isMap ? seg.slice(0, -2) : seg;
    values = values.map((v) =>
      key === "length" && Array.isArray(v)
        ? v.length
        : v && typeof v === "object"
          ? (v as Record<string, unknown>)[key]
          : undefined,
    );
    if (isMap) {
      values = values.flatMap((v) => (Array.isArray(v) ? v : []));
      mapped = true;
    }
  }
  return mapped ? values : values[0];
}

function runCheck(report: GradeReport, c: Check): string | null {
  const actual = resolvePath(report, c.path);
  const num = typeof actual === "number" ? actual : Number.NaN;
  const v = c.value as number;
  let ok: boolean;
  switch (c.op) {
    case "==":
      ok = fmt(actual) === fmt(c.value);
      break;
    case ">=":
      ok = num >= v;
      break;
    case "<=":
      ok = num <= v;
      break;
    case ">":
      ok = num > v;
      break;
    case "<":
      ok = num < v;
      break;
    case "includes":
      ok = Array.isArray(actual) && actual.some((a) => fmt(a) === fmt(c.value));
      break;
    case "excludes":
      ok = Array.isArray(actual) && !actual.some((a) => fmt(a) === fmt(c.value));
      break;
  }
  return ok ? null : `${c.path} ${c.op} ${fmt(c.value)} (actual ${fmt(actual)})`;
}

/** Every expectation that the report violates (empty = the fixture passes). */
export function checkFixture(fixture: Fixture, report: GradeReport): string[] {
  const failures: string[] = [];
  const e = fixture.expectation.expect;
  const graders = { ...(e.graders ?? {}) };
  if (fixture.group !== "composite" && fixture.polarity !== "limits") {
    const own = graders[fixture.group] ?? {};
    graders[fixture.group] = { pass: fixture.polarity === "good", ...own };
  }
  for (const [id, exp] of Object.entries(graders)) {
    const r = report.results.find((x) => x.grader === id);
    if (!r) {
      failures.push(`${id}: missing from report`);
      continue;
    }
    if (exp.pass !== undefined && r.pass !== exp.pass) {
      failures.push(`${id}.pass expected ${exp.pass}, got ${r.pass}`);
    }
    if (exp.applicable !== undefined && r.applicable !== exp.applicable) {
      failures.push(`${id}.applicable expected ${exp.applicable}, got ${r.applicable}`);
    }
    if (exp.score !== undefined && !inRange(r.score, exp.score)) {
      failures.push(`${id}.score expected ${fmt(exp.score)}, got ${fmt(r.score)}`);
    }
  }
  const compositeRange =
    e.composite ??
    (fixture.group === "composite" && fixture.polarity !== "limits"
      ? fixture.polarity === "good"
        ? { min: REFERENCE_BAR }
        : { max: REFERENCE_BAR - 1e-9 }
      : undefined);
  if (compositeRange !== undefined && !inRange(report.composite, compositeRange)) {
    failures.push(`composite expected ${fmt(compositeRange)}, got ${report.composite}`);
  }
  if (e.gatedBy !== undefined && (report.gatedBy ?? null) !== e.gatedBy) {
    failures.push(`gatedBy expected ${fmt(e.gatedBy)}, got ${fmt(report.gatedBy ?? null)}`);
  }
  for (const c of e.checks ?? []) {
    const f = runCheck(report, c);
    if (f) failures.push(f);
  }
  return failures;
}
