/**
 * pnpm bench:validate [--local] [--filter <substring>] [--concurrency <n>]
 *
 * Grades every fixture in evals/fixtures and checks it against its expectation file.
 * Exits non-zero unless 100% of expectations pass and every folder has ≥ 3 fixtures.
 * Writes evals/fixtures/validate.report.<docker|local>.json (the Docker report is committed).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  createGrader,
  GRADER_VERSION,
  type GradeReport,
  GradeReportSchema,
  grade,
  SSIM_OPTIONS,
  VISUAL_METRIC,
} from "@fixpoint/graders";
import { DEFAULT_VIEWPORT, type RenderOutput, render } from "@fixpoint/render-harness";
import { checkFixture, type Fixture, loadFixtures } from "./fixtures.js";
import { FIXTURES_DIR, repoRelative } from "./paths.js";

const { values } = parseArgs({
  options: {
    local: { type: "boolean", default: false },
    filter: { type: "string" },
    concurrency: { type: "string", default: "3" },
  },
});
const mode = values.local ? "local" : "docker";
const concurrency = Math.max(1, Number(values.concurrency) || 1);

interface Outcome {
  id: string;
  ok: boolean;
  failures: string[];
  ms: number;
  composite?: number;
  gatedBy?: string;
  graders?: Record<string, { pass: boolean; score: number | null }>;
  error?: string;
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

const t0 = performance.now();
const { fixtures: all, problems } = loadFixtures(FIXTURES_DIR);
const fixtures = values.filter ? all.filter((f) => f.id.includes(values.filter as string)) : all;
const grader = await createGrader({ render: { mode } });

// Reference renders, shared by fixtures that point at the same file, viewport and scheme.
const refCache = new Map<string, Promise<RenderOutput>>();
function renderReference(f: Fixture): Promise<RenderOutput> | undefined {
  if (!f.referencePath) return undefined;
  const viewport = f.expectation.viewport ?? DEFAULT_VIEWPORT;
  const colorScheme = f.expectation.colorScheme ?? "light";
  const key = `${f.referencePath}|${viewport.w}x${viewport.h}|${colorScheme}`;
  let p = refCache.get(key);
  if (!p) {
    const tsx = f.referencePath === f.tsxPath ? f.tsx : undefined;
    p = render(
      { tsx: tsx ?? readFileSync(f.referencePath, "utf8"), viewport, colorScheme },
      { mode },
    );
    refCache.set(key, p);
  }
  return p;
}

const outcomes = await pool(fixtures, concurrency, async (f): Promise<Outcome> => {
  let start = performance.now();
  try {
    const ref = await renderReference(f);
    // Time the grade itself, not the wait for a shared reference render.
    start = performance.now();
    if (ref && (ref.status !== "ok" || !ref.screenshot)) {
      throw new Error(`reference render failed: ${ref.status} ${ref.error ?? ""}`);
    }
    const { report } = await grade(grader, {
      caseId: f.id,
      datasetVersion: "fixtures",
      tsx: f.tsx,
      viewport: f.expectation.viewport ?? DEFAULT_VIEWPORT,
      colorScheme: f.expectation.colorScheme ?? "light",
      ...(ref?.screenshot ? { referencePng: ref.screenshot } : {}),
      screenshotPath: "",
    });
    const parsed: GradeReport = GradeReportSchema.parse(report);
    const failures = checkFixture(f, parsed);
    const ms = Math.round(performance.now() - start);
    const o: Outcome = {
      id: f.id,
      ok: failures.length === 0,
      failures,
      ms,
      composite: parsed.composite,
      ...(parsed.gatedBy ? { gatedBy: parsed.gatedBy } : {}),
      graders: Object.fromEntries(
        parsed.results.map((r) => [r.grader, { pass: r.pass, score: r.score }]),
      ),
    };
    console.error(
      `${o.ok ? "PASS" : "FAIL"} ${f.id} (${ms} ms)${o.ok ? "" : `\n  - ${failures.join("\n  - ")}`}`,
    );
    return o;
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error(`ERROR ${f.id}: ${error}`);
    return {
      id: f.id,
      ok: false,
      failures: [error],
      ms: Math.round(performance.now() - start),
      error,
    };
  }
});

const passed = outcomes.filter((o) => o.ok).length;
const ok = problems.length === 0 && passed === outcomes.length && outcomes.length > 0;
const gradeMs = outcomes.map((o) => o.ms);
const report = {
  command: "bench:validate",
  mode,
  date: new Date().toISOString(),
  graderVersion: GRADER_VERSION,
  visualMetric: { metric: VISUAL_METRIC, options: SSIM_OPTIONS },
  filter: values.filter ?? null,
  fixtures: outcomes.length,
  passed,
  accuracy: outcomes.length ? passed / outcomes.length : 0,
  structuralProblems: problems,
  /**
   * Wall time of each grade() call while `concurrency` grades share the machine. The single-grade
   * budget (A1 M3: < 15 s) is measured one at a time with `pnpm bench:grade`.
   */
  concurrency,
  gradeMs: {
    max: Math.max(...gradeMs),
    mean: Math.round(gradeMs.reduce((s, x) => s + x, 0) / Math.max(1, gradeMs.length)),
  },
  durationMs: Math.round(performance.now() - t0),
  ok,
  outcomes,
};
const reportPath = join(FIXTURES_DIR, `validate.report.${mode}.json`);
if (!values.filter) writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

for (const p of problems) console.error(`PROBLEM ${p.where}: ${p.problem}`);
console.error(
  `\n${passed}/${outcomes.length} fixture expectations pass (${mode})` +
    `; ${problems.length} structural problems; slowest grade ${report.gradeMs.max} ms` +
    (values.filter ? "" : `\nreport: ${repoRelative(reportPath)}`),
);
process.exit(ok ? 0 : 1);
