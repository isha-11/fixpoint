/**
 * Grade one candidate: type-check it and render it (in parallel), run the six graders, and
 * combine them into a GradeReport. Rendering uses the Docker sandbox unless the caller asks for
 * local mode (development and tests only; never for results).
 */
import { createShadcnAdapter, type DesignSystemAdapter } from "@fixpoint/ds-adapter";
import {
  type RenderOptions,
  type RenderOutput,
  render,
  type Viewport,
} from "@fixpoint/render-harness";
import { gradeA11y } from "./a11y.js";
import { type CompileEnv, compileEnvFor, gradeCompile } from "./compile.js";
import { gradeComponents } from "./components.js";
import { composite } from "./composite.js";
import { AXE_TAGS, GRADER_VERSION } from "./config.js";
import { gradeRender } from "./render-grader.js";
import { analyzeSource } from "./source.js";
import { gradeTokens } from "./tokens.js";
import { type GradeReport, GradeReportSchema, type GraderResult } from "./types.js";
import { gradeVisual } from "./visual.js";

export interface GradeInput {
  caseId: string;
  datasetVersion: string;
  tsx: string;
  viewport: Viewport;
  colorScheme?: "light" | "dark";
  /** Reference (synthetic) or input (real) screenshot, PNG. Omitted → visual not applicable. */
  referencePng?: Buffer;
  /** Where the caller stores the candidate screenshot; recorded in the report. */
  screenshotPath: string;
}

export interface Grader {
  adapter: DesignSystemAdapter;
  compileEnv: CompileEnv;
  dsModules: ReadonlySet<string>;
  equivalents: Record<string, string>;
  render: RenderOptions;
}

export interface GradeOutput {
  report: GradeReport;
  screenshot?: Buffer;
  render: RenderOutput;
}

/** The harness itself failed; the candidate is not to blame and no report is produced. */
export class HarnessError extends Error {
  override name = "HarnessError";
}

export async function createGrader(
  opts: { adapter?: DesignSystemAdapter; render?: RenderOptions } = {},
): Promise<Grader> {
  const adapter = opts.adapter ?? createShadcnAdapter();
  const components = await adapter.components();
  return {
    adapter,
    compileEnv: compileEnvFor(adapter),
    dsModules: new Set(components.map((c) => c.importPath)),
    equivalents: adapter.rawEquivalents(),
    render: opts.render ?? {},
  };
}

export async function grade(grader: Grader, input: GradeInput): Promise<GradeOutput> {
  const facts = analyzeSource(input.tsx);
  const [compile, rendered] = await Promise.all([
    gradeCompile(input.tsx, facts, grader.compileEnv),
    render(
      {
        tsx: input.tsx,
        viewport: input.viewport,
        colorScheme: input.colorScheme ?? "light",
        probes: { axe: { tags: [...AXE_TAGS] }, content: true },
      },
      grader.render,
    ),
  ]);
  if (rendered.status === "harness-error") {
    throw new HarnessError(`render harness failed: ${rendered.error ?? "unknown error"}`);
  }

  const results: GraderResult[] = [
    compile,
    gradeRender(rendered),
    gradeA11y(rendered.probes?.axe),
    gradeVisual(rendered.screenshot, input.referencePng),
    gradeTokens(facts, grader.adapter),
    gradeComponents(facts, grader.dsModules, grader.equivalents),
  ];
  const content = rendered.probes?.content;
  const c = composite(results, content);
  const report = GradeReportSchema.parse({
    caseId: input.caseId,
    datasetVersion: input.datasetVersion,
    graderVersion: GRADER_VERSION,
    results: results.map((r) =>
      r.grader === "render" && content ? { ...r, details: { ...r.details, content } } : r,
    ),
    composite: c.composite,
    ...(c.gatedBy ? { gatedBy: c.gatedBy } : {}),
    screenshotPath: rendered.screenshot ? input.screenshotPath : "",
    weights: c.weights,
  });
  return {
    report,
    render: rendered,
    ...(rendered.screenshot ? { screenshot: rendered.screenshot } : {}),
  };
}
