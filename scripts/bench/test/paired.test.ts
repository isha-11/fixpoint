import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGrader, type GradeReport, type Grader } from "@fixpoint/graders";
import { createProviderRegistry } from "@fixpoint/providers";
import type { GenerateCallInput, ModelCaller } from "@fixpoint/workflow";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  drawCaseClusters,
  mulberry32,
  pairedCaseBootstrap,
  passSnapshot,
  summarizeGraderChanges,
  summarizePassRates,
} from "../src/metrics.js";
import {
  evaluatePairedCase,
  type PairedCaseRepeatResult,
  type PairedRunMeta,
  repeatDirName,
  runPairedBenchmark,
  summarizePairedRun,
} from "../src/paired.js";
import { DATASETS_DIR } from "../src/paths.js";
import { parseBenchRunArgs } from "../src/run.js";

const SHARED_TSX = "export default function Shared() { return <main>SHARED_DRAFT_MARKER</main>; }";
const REPAIR_TSX = "export default function Repair() { return <main>REPAIR_DRAFT</main>; }";
const RESAMPLE_TSX = "export default function Resample() { return <main>RESAMPLE_DRAFT</main>; }";

function messageText(call: GenerateCallInput): string {
  return call.messages
    .map((m) => {
      if (typeof m.content === "string") return m.content;
      return m.content.map((p) => (p.type === "text" ? p.text : `[${p.type}]`)).join("\n");
    })
    .join("\n");
}

function fakeReport(opts: {
  caseId?: string;
  compile?: boolean;
  render?: boolean;
  a11y?: boolean;
  visual?: number;
  composite?: number;
}): GradeReport {
  const compile = opts.compile ?? true;
  const render = opts.render ?? true;
  const a11y = opts.a11y ?? true;
  const visual = opts.visual ?? 0.4;
  const gatedBy = !compile ? "compile" : !render ? "render" : undefined;
  return {
    caseId: opts.caseId ?? "syn-0074",
    datasetVersion: "v0.1.0",
    graderVersion: "test",
    results: [
      {
        grader: "compile",
        applicable: true,
        pass: compile,
        score: compile ? 1 : 0,
        details: {},
        durationMs: 1,
      },
      {
        grader: "render",
        applicable: true,
        pass: render,
        score: render ? 1 : 0,
        details: {},
        durationMs: 1,
      },
      {
        grader: "a11y",
        applicable: true,
        pass: a11y,
        score: a11y ? 1 : 0,
        details: a11y ? {} : { error: "serious contrast" },
        durationMs: 1,
      },
      {
        grader: "visual",
        applicable: true,
        pass: visual >= 0.85,
        score: visual,
        details: {},
        durationMs: 1,
      },
      {
        grader: "tokens",
        applicable: true,
        pass: true,
        score: 1,
        details: {},
        durationMs: 1,
      },
      {
        grader: "components",
        applicable: true,
        pass: true,
        score: 1,
        details: {},
        durationMs: 1,
      },
    ],
    composite: opts.composite ?? (gatedBy ? 0 : 0.7),
    ...(gatedBy ? { gatedBy } : {}),
    screenshotPath: "",
    weights: { visual: 0.35, a11y: 0.25, tokens: 0.2, components: 0.2 },
  };
}

describe("paired repair vs resample", () => {
  let grader: Grader;
  beforeAll(async () => {
    grader = await createGrader({ render: { mode: "local" } });
  });

  it("shares one first draft, keeps resample uninformed, and uses one temperature", async () => {
    const calls: GenerateCallInput[] = [];
    const caller: ModelCaller = async (call) => {
      calls.push(call);
      const text = messageText(call);
      if (calls.length === 1) {
        return {
          text: `\`\`\`tsx\n${SHARED_TSX}\n\`\`\``,
          usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
        };
      }
      if (text.includes("Grader Feedback")) {
        return {
          text: `\`\`\`tsx\n${REPAIR_TSX}\n\`\`\``,
          usage: { inputTokens: 20, outputTokens: 6, totalTokens: 26 },
        };
      }
      return {
        text: `\`\`\`tsx\n${RESAMPLE_TSX}\n\`\`\``,
        usage: { inputTokens: 11, outputTokens: 5, totalTokens: 16 },
      };
    };

    const gradeFn = async (_g: Grader, input: { tsx: string }) => ({
      report: fakeReport({
        composite: input.tsx.includes("SHARED_DRAFT_MARKER") ? 0.5 : 0.6,
        visual: input.tsx.includes("SHARED_DRAFT_MARKER") ? 0.2 : 0.3,
      }),
    });

    const result = await evaluatePairedCase(
      {
        caseId: "syn-0074",
        datasetVersion: "v0.1.0",
        description: "A settings form.",
        viewport: { w: 1280, h: 800 },
      },
      {
        grader,
        caller,
        temperature: 0.8,
        maxIterations: 3,
        targetScore: 0.99,
        supportsVision: false,
        gradeFn,
      },
    );

    expect(calls).toHaveLength(5);
    expect(result.shared.tsx).toContain("SHARED_DRAFT_MARKER");
    expect(result.repair.steps[0]?.tsx).toBe(result.shared.tsx);
    expect(result.resample.steps[0]?.tsx).toBe(result.shared.tsx);
    expect(result.repair.temperature).toBe(0.8);
    expect(result.resample.temperature).toBe(0.8);

    const repairPrompts = calls.slice(1, 3).map(messageText);
    const resamplePrompts = calls.slice(3).map(messageText);
    expect(repairPrompts).toHaveLength(2);
    expect(resamplePrompts).toHaveLength(2);
    expect(repairPrompts[0]).toContain("SHARED_DRAFT_MARKER");
    for (const prompt of repairPrompts) {
      expect(prompt).toContain("Grader Feedback");
      expect(prompt).toContain("Previous TSX");
    }
    for (const prompt of resamplePrompts) {
      expect(prompt).not.toContain("Grader Feedback");
      expect(prompt).not.toContain("SHARED_DRAFT_MARKER");
      expect(prompt).not.toContain("Previous TSX");
      expect(prompt).toContain("Generate a complete React/TSX component");
    }
    expect(result.repair.usage.totalTokens).toBe(15 + 26 + 26);
    expect(result.resample.usage.totalTokens).toBe(15 + 16 + 16);
  });

  it("excludes failed drafts from per-grader changes but counts them as pass-metric failures", () => {
    const failed = fakeReport({
      compile: false,
      render: false,
      a11y: false,
      visual: 0,
      composite: 0,
    });
    const ok = fakeReport({ visual: 0.4, composite: 0.7 });
    const changes = summarizeGraderChanges([
      { initial: { report: failed }, best: { report: ok } },
      { initial: { report: ok }, best: { report: fakeReport({ visual: 0.5, composite: 0.8 }) } },
    ]);
    expect(changes.included).toBe(1);
    expect(changes.excluded).toBe(1);
    expect(changes.excludedByReason[0]?.reason).toContain("initial_compile_failed");
    expect(changes.graders.visual?.count).toBe(1);
    expect(changes.graders.visual?.meanInitial).toBeCloseTo(0.4, 6);

    const rates = summarizePassRates([passSnapshot(failed), passSnapshot(ok)]);
    expect(rates.n).toBe(2);
    expect(rates.primary.count).toBe(1);
    expect(rates.compiles.count).toBe(1);
    expect(rates.renders.count).toBe(1);
  });

  it("bootstraps by case, keeps repeats together, and is reproducible", () => {
    const cases = [
      {
        caseId: "syn-0074",
        repeats: [
          { repairPrimary: true, resamplePrimary: false },
          { repairPrimary: true, resamplePrimary: false },
        ],
      },
      {
        caseId: "real-0001",
        repeats: [
          { repairPrimary: false, resamplePrimary: true },
          { repairPrimary: false, resamplePrimary: true },
        ],
      },
    ];
    const drawn = drawCaseClusters(cases, mulberry32(7));
    expect(drawn).toHaveLength(2);
    for (const cluster of drawn) {
      expect(cluster.repeats).toHaveLength(2);
      expect(cluster.repeats[0]).toEqual(cluster.repeats[1]);
    }

    const a = pairedCaseBootstrap(cases, { seed: 20261225, samples: 200 });
    const b = pairedCaseBootstrap(cases, { seed: 20261225, samples: 200 });
    expect(a).toEqual(b);
    expect(a.unit).toBe("case");
    expect(a.repeatsKeptTogether).toBe(true);
    expect(a.estimate).toBeCloseTo(0, 6);
  });
});

describe("paired repeats persistence", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
    dirs.length = 0;
  });

  it("stores every repeat separately and refuses to overwrite", async () => {
    const grader = await createGrader({ render: { mode: "local" } });
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      };
    };
    const gradeFn = async () => ({ report: fakeReport({ composite: 0.4 }) });
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-"));
    dirs.push(outDir);

    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--repeats",
      "2",
      "--cases",
      "syn-0074",
      "--local",
      "--out",
      outDir,
    ]);

    const summary = await runPairedBenchmark({
      args,
      selectedCases: [
        {
          id: "syn-0074",
          source: "synthetic",
          split: "dev",
          category: "form",
          input: { description: "A settings form.", viewport: { w: 1280, h: 800 } },
          license: { spdx: "CC-BY-4.0" },
          reviewed: false,
          tags: [],
        },
      ],
      datasetDir: join(DATASETS_DIR, "v0.1.0"),
      outDir,
      renderMode: "local",
      grader,
      caller,
      registry: createProviderRegistry(),
      startedAt: new Date(),
      gradeFn,
    });

    expect(summary.observations).toBe(2);
    const r1 = readFileSync(
      join(outDir, "cases", "syn-0074", repeatDirName(1), "shared", "iter-1.tsx"),
      "utf8",
    );
    const r2 = readFileSync(
      join(outDir, "cases", "syn-0074", repeatDirName(2), "shared", "iter-1.tsx"),
      "utf8",
    );
    expect(r1).toContain("CALL_");
    expect(r2).toContain("CALL_");
    expect(r1).not.toBe(r2);

    await expect(
      runPairedBenchmark({
        args,
        selectedCases: [
          {
            id: "syn-0074",
            source: "synthetic",
            split: "dev",
            category: "form",
            input: { description: "A settings form.", viewport: { w: 1280, h: 800 } },
            license: { spdx: "CC-BY-4.0" },
            reviewed: false,
            tags: [],
          },
        ],
        datasetDir: join(DATASETS_DIR, "v0.1.0"),
        outDir,
        renderMode: "local",
        grader,
        caller,
        registry: createProviderRegistry(),
        startedAt: new Date(),
        gradeFn,
      }),
    ).rejects.toThrow(/Refusing to overwrite/);
  });
});

describe("paired summary reporting", () => {
  it("reports synthetic and real separately and lists real cases by app", () => {
    const meta = {
      gitCommit: "abc",
      gitDirty: false,
      dockerImage: null,
      dockerImageDigest: null,
      model: "gemini:gemini-2.5-flash",
      datasetVersion: "v0.1.0",
      split: "dev",
      final: false,
      paired: true as const,
      repeats: 1,
      maxIterations: 3,
      temperature: 0.8,
      repairTemperature: 0.8,
      resampleTemperature: 0.8,
      targetScore: 0.98,
      renderMode: "local" as const,
      official: false,
      graderVersion: "test",
      supportsVision: true,
      delayMs: 0,
      bootstrapSeed: 20261225,
      bootstrapSamples: 50,
      startedAt: "2026-01-01T00:00:00.000Z",
      finishedAt: "2026-01-01T00:01:00.000Z",
    } satisfies PairedRunMeta;

    const okPass = passSnapshot(fakeReport({}));
    const row = (
      caseId: string,
      source: "synthetic" | "real",
      app?: string,
    ): PairedCaseRepeatResult => ({
      caseId,
      repeat: 1,
      category: "form",
      source,
      split: "dev",
      ...(app ? { app } : {}),
      status: "ok",
      durationMs: 1,
      repair: {
        arm: "repair",
        temperature: 0.8,
        iterationsUsed: 3,
        stoppedReason: "max_iterations",
        bestIteration: 2,
        usage: { inputTokens: 3, outputTokens: 3, totalTokens: 6 },
        initial: okPass,
        best: okPass,
        last: okPass,
        initialComposite: 0.5,
        bestComposite: 0.7,
        lastComposite: 0.6,
        steps: [
          {
            iteration: 1,
            phase: "generate",
            tsx: "a",
            report: fakeReport({ caseId }),
            durationMs: 1,
            pass: okPass,
          },
          {
            iteration: 2,
            phase: "repair",
            tsx: "b",
            report: fakeReport({ caseId, visual: 0.5 }),
            durationMs: 1,
            pass: okPass,
          },
        ],
      },
      resample: {
        arm: "resample",
        temperature: 0.8,
        iterationsUsed: 3,
        stoppedReason: "max_iterations",
        bestIteration: 1,
        usage: { inputTokens: 3, outputTokens: 3, totalTokens: 6 },
        initial: okPass,
        best: okPass,
        last: okPass,
        initialComposite: 0.5,
        bestComposite: 0.5,
        lastComposite: 0.4,
        steps: [
          {
            iteration: 1,
            phase: "generate",
            tsx: "a",
            report: fakeReport({ caseId }),
            durationMs: 1,
            pass: okPass,
          },
        ],
      },
    });

    const summary = summarizePairedRun(meta, [
      row("syn-0074", "synthetic"),
      row("real-0001", "real", "gitea@v28.4.0"),
    ]);
    expect(summary.passRates.repair.synthetic.best.primary.n).toBe(1);
    expect(summary.passRates.repair.real.best.primary.n).toBe(1);
    expect(summary.passRates.repair.realByApp["gitea@v28.4.0"]?.caseIds).toEqual(["real-0001"]);
    expect(summary.tokenUsage.runTotal.totalTokens).toBe(6 + 6 + 6 + 6);
  });
});
