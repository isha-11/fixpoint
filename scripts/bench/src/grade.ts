/**
 * pnpm bench:grade --case <id> --file <candidate.tsx> [--dataset <version|dir>] [--out <dir>] [--local]
 *
 * Grades one candidate against one case and prints a schema-valid GradeReport (JSON) on stdout.
 * Writes `<out>/<caseId>.png` (the candidate screenshot) and `<out>/<caseId>.grade.json`.
 * Renders in the Docker sandbox; `--local` (host Chromium, no isolation) is for development only.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createGrader, GradeReportSchema, grade } from "@fixpoint/graders";
import { loadCase, REPO_ROOT, repoRelative, resolveDatasetDir, userPath } from "./paths.js";

const { values } = parseArgs({
  options: {
    case: { type: "string" },
    file: { type: "string" },
    dataset: { type: "string" },
    out: { type: "string" },
    local: { type: "boolean", default: false },
  },
});

if (!values.case || !values.file) {
  console.error(
    "usage: pnpm bench:grade --case <id> --file <candidate.tsx> [--dataset <version|dir>] [--out <dir>] [--local]",
  );
  process.exit(2);
}

try {
  const t0 = performance.now();
  const loaded = loadCase(resolveDatasetDir(values.dataset), values.case);
  const tsx = readFileSync(userPath(values.file), "utf8");
  const outDir = values.out ? userPath(values.out) : join(REPO_ROOT, "evals", "tmp", "grades");
  mkdirSync(outDir, { recursive: true });
  const screenshotFile = join(outDir, `${loaded.case.id}.png`);

  const grader = await createGrader({ render: { mode: values.local ? "local" : "docker" } });
  const { report, screenshot } = await grade(grader, {
    caseId: loaded.case.id,
    datasetVersion: loaded.datasetVersion,
    tsx,
    viewport: loaded.case.input.viewport,
    colorScheme: loaded.colorScheme,
    ...(loaded.referencePng ? { referencePng: loaded.referencePng } : {}),
    screenshotPath: repoRelative(screenshotFile),
  });
  GradeReportSchema.parse(report);
  if (screenshot) writeFileSync(screenshotFile, screenshot);
  const json = JSON.stringify(report, null, 2);
  writeFileSync(join(outDir, `${loaded.case.id}.grade.json`), `${json}\n`);
  process.stdout.write(`${json}\n`);
  console.error(
    `graded ${loaded.case.id} in ${Math.round(performance.now() - t0)} ms` +
      ` (${values.local ? "local, unsandboxed" : "docker"}): composite ${report.composite}` +
      (report.gatedBy ? `, gated by ${report.gatedBy}` : ""),
  );
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
