import type { BenchmarkCase } from "@fixpoint/graders";
import { describe, expect, it } from "vitest";
import {
  type BenchCaseOutcome,
  type BenchRunMeta,
  parseBenchRunArgs,
  selectCases,
  summarizeRun,
} from "../src/run.js";

function makeCase(id: string, overrides: Partial<BenchmarkCase> = {}): BenchmarkCase {
  return {
    id,
    source: id.startsWith("syn") ? "synthetic" : "real",
    split: "dev",
    category: "form",
    input: { description: "A test UI.", viewport: { w: 1280, h: 800 } },
    license: { spdx: "CC-BY-4.0" },
    reviewed: true,
    tags: [],
    ...overrides,
  };
}

describe("parseBenchRunArgs", () => {
  it("parses defaults with only --model", () => {
    const args = parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash"]);
    expect(args).toEqual({
      help: false,
      model: "gemini:gemini-2.5-flash",
      split: "dev",
      final: false,
      smoke: false,
      maxIterations: 3,
      strategy: "repair",
      targetScore: 0.98,
      delayMs: 0,
      local: false,
      supportsVision: true,
      paired: false,
      repeats: 1,
      bootstrapSeed: 20261225,
      bootstrapSamples: 2000,
    });
  });

  it("parses --strategy resample with --temperature and rejects invalid values", () => {
    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--strategy",
      "resample",
      "--temperature",
      "0.8",
    ]);
    expect(args.strategy).toBe("resample");
    expect(args.temperature).toBe(0.8);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--strategy", "agent"]),
    ).toThrow(/Invalid --strategy/i);
    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--temperature", "3"]),
    ).toThrow(/Invalid --temperature/i);
  });

  it("defaults paired temperature to 0.8 and parses --repeats", () => {
    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--repeats",
      "3",
    ]);
    expect(args.paired).toBe(true);
    expect(args.repeats).toBe(3);
    expect(args.temperature).toBe(0.8);

    const custom = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--temperature",
      "0.4",
    ]);
    expect(custom.temperature).toBe(0.4);
  });

  it("parses all flags", () => {
    const args = parseBenchRunArgs([
      "--model",
      "groq:llama-3.3-70b-versatile",
      "--dataset",
      "v0.1.0",
      "--split",
      "all",
      "--final",
      "--category",
      "dashboard",
      "--source",
      "synthetic",
      "--cases",
      "syn-0001, syn-0002",
      "--limit",
      "5",
      "--max-iterations",
      "4",
      "--target-score",
      "0.95",
      "--delay-ms",
      "4000",
      "--local",
      "--no-vision",
      "--out",
      "evals/results/custom",
    ]);

    expect(args).toEqual({
      help: false,
      model: "groq:llama-3.3-70b-versatile",
      dataset: "v0.1.0",
      split: "all",
      final: true,
      category: "dashboard",
      source: "synthetic",
      caseIds: ["syn-0001", "syn-0002"],
      smoke: false,
      limit: 5,
      maxIterations: 4,
      strategy: "repair",
      targetScore: 0.95,
      delayMs: 4000,
      local: true,
      supportsVision: false,
      paired: false,
      repeats: 1,
      bootstrapSeed: 20261225,
      bootstrapSamples: 2000,
      out: "evals/results/custom",
    });
  });

  it("parses --smoke and rejects combining --smoke with --cases", () => {
    const args = parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--smoke"]);
    expect(args.smoke).toBe(true);
    expect(args.caseIds).toBeUndefined();

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--smoke", "--cases", "syn-0001"]),
    ).toThrow(/Cannot combine --smoke with --cases/i);
  });

  it("handles --help and -h without requiring --model", () => {
    expect(parseBenchRunArgs(["--help"]).help).toBe(true);
    expect(parseBenchRunArgs(["-h"]).help).toBe(true);
  });

  it("throws when --model is missing", () => {
    expect(() => parseBenchRunArgs([])).toThrow(/Missing required --model/i);
  });

  it("validates --category, --split, --source, --limit, --max-iterations, --target-score, --delay-ms, --cases", () => {
    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--category", "invalid"]),
    ).toThrow(/Invalid --category/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--split", "test"]),
    ).toThrow(/Invalid --split/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--source", "manual"]),
    ).toThrow(/Invalid --source/i);

    expect(() => parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--limit", "0"])).toThrow(
      /Invalid --limit/i,
    );

    expect(() => parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--limit=-2"])).toThrow(
      /Invalid --limit/i,
    );

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--limit", "abc"]),
    ).toThrow(/Invalid --limit/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--max-iterations", "0"]),
    ).toThrow(/Invalid --max-iterations/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--target-score", "1.5"]),
    ).toThrow(/Invalid --target-score/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--delay-ms=-100"]),
    ).toThrow(/Invalid --delay-ms/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--delay-ms", "1.5"]),
    ).toThrow(/Invalid --delay-ms/i);

    expect(() =>
      parseBenchRunArgs(["--model", "gemini:gemini-2.5-flash", "--cases", " , "]),
    ).toThrow(/Invalid --cases/i);
  });
});

describe("selectCases", () => {
  const sampleCases: BenchmarkCase[] = [
    makeCase("syn-0003", { split: "dev", category: "form", source: "synthetic" }),
    makeCase("syn-0001", { split: "dev", category: "dashboard", source: "synthetic" }),
    makeCase("syn-0002", { split: "heldout", category: "form", source: "synthetic" }),
    makeCase("real-0001", { split: "dev", category: "form", source: "real" }),
    makeCase("real-0002", { split: "heldout", category: "dashboard", source: "real" }),
  ];

  it("refuses heldout and all splits without --final", () => {
    expect(() => selectCases(sampleCases, { split: "heldout", final: false })).toThrow(/--final/i);
    expect(() => selectCases(sampleCases, { split: "all", final: false })).toThrow(/--final/i);
  });

  it("allows heldout and all splits with --final", () => {
    const heldout = selectCases(sampleCases, { split: "heldout", final: true });
    expect(heldout.map((c) => c.id)).toEqual(["real-0002", "syn-0002"]);

    const all = selectCases(sampleCases, { split: "all", final: true });
    expect(all.map((c) => c.id)).toEqual([
      "real-0001",
      "real-0002",
      "syn-0001",
      "syn-0002",
      "syn-0003",
    ]);
  });

  it("filters by split, category, source, sorts by id, and applies limit", () => {
    const devForms = selectCases(sampleCases, {
      split: "dev",
      final: false,
      category: "form",
    });
    expect(devForms.map((c) => c.id)).toEqual(["real-0001", "syn-0003"]);

    const devSyntheticForms = selectCases(sampleCases, {
      split: "dev",
      final: false,
      category: "form",
      source: "synthetic",
    });
    expect(devSyntheticForms.map((c) => c.id)).toEqual(["syn-0003"]);

    const limited = selectCases(sampleCases, {
      split: "dev",
      final: false,
      limit: 2,
    });
    expect(limited.map((c) => c.id)).toEqual(["real-0001", "syn-0001"]);
  });

  it("supports explicit --cases with heldout protection and unknown ID errors", () => {
    const picked = selectCases(sampleCases, {
      split: "dev",
      final: false,
      caseIds: ["syn-0003", "real-0001", "syn-0003"],
    });
    expect(picked.map((c) => c.id)).toEqual(["syn-0003", "real-0001"]);

    expect(() =>
      selectCases(sampleCases, {
        split: "dev",
        final: false,
        caseIds: ["syn-0001", "syn-0002"],
      }),
    ).toThrow(/heldout case "syn-0002" without --final/i);

    const heldoutPicked = selectCases(sampleCases, {
      split: "dev",
      final: true,
      caseIds: ["syn-0002"],
    });
    expect(heldoutPicked.map((c) => c.id)).toEqual(["syn-0002"]);

    expect(() =>
      selectCases(sampleCases, {
        split: "dev",
        final: false,
        caseIds: ["syn-0001", "syn-9999"],
      }),
    ).toThrow(/Unknown case ID\(s\): syn-9999/i);
  });
});

describe("summarizeRun", () => {
  const meta: BenchRunMeta = {
    model: "gemini:gemini-2.5-flash",
    datasetVersion: "v0.1.0",
    split: "dev",
    final: false,
    maxIterations: 3,
    strategy: "repair",
    targetScore: 0.98,
    renderMode: "local",
    official: false,
    graderVersion: "test",
    supportsVision: true,
    delayMs: 1000,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:01:00.000Z",
  };

  it("computes means, deltas, category breakdown, token usage, and handles failed cases", () => {
    const outcomes: BenchCaseOutcome[] = [
      {
        caseId: "syn-0001",
        category: "form",
        source: "synthetic",
        split: "dev",
        status: "ok",
        initialComposite: 0.6,
        bestComposite: 0.9,
        delta: 0.3,
        bestIteration: 2,
        iterations: 3,
        stoppedReason: "max_iterations",
        usage: { inputTokens: 1000, outputTokens: 500, totalTokens: 1500 },
        durationMs: 4000,
      },
      {
        caseId: "syn-0002",
        category: "form",
        source: "synthetic",
        split: "dev",
        status: "ok",
        initialComposite: 0.98,
        bestComposite: 0.98,
        delta: 0,
        bestIteration: 1,
        iterations: 1,
        stoppedReason: "target_reached",
        usage: { inputTokens: 400, outputTokens: 200, totalTokens: 600 },
        durationMs: 1500,
      },
      {
        caseId: "syn-0003",
        category: "dashboard",
        source: "synthetic",
        split: "dev",
        status: "ok",
        initialComposite: 0.5,
        bestComposite: 0.8,
        delta: 0.3,
        bestIteration: 3,
        iterations: 3,
        stoppedReason: "max_iterations",
        usage: { inputTokens: 1200, outputTokens: 600, totalTokens: 1800 },
        durationMs: 5000,
      },
      {
        caseId: "syn-0004",
        category: "dashboard",
        source: "synthetic",
        split: "dev",
        status: "error",
        error: "HTTP 429 rate limited",
        durationMs: 500,
      },
    ];

    const summary = summarizeRun(meta, outcomes);
    expect(summary.meta).toBe(meta);
    expect(summary.casesTotal).toBe(4);
    expect(summary.casesSucceeded).toBe(3);
    expect(summary.casesFailed).toBe(1);
    expect(summary.meanInitialComposite).toBeCloseTo((0.6 + 0.98 + 0.5) / 3, 6);
    expect(summary.meanBestComposite).toBeCloseTo((0.9 + 0.98 + 0.8) / 3, 6);
    expect(summary.meanDelta).toBeCloseTo(
      summary.meanBestComposite - summary.meanInitialComposite,
      6,
    );
    expect(summary.improvedCount).toBe(2);
    expect(summary.targetReachedCount).toBe(1);
    expect(summary.totalUsage).toEqual({
      inputTokens: 2600,
      outputTokens: 1300,
      totalTokens: 3900,
    });
    expect(summary.totalDurationMs).toBe(11000);
    expect(summary.cases).toEqual(outcomes);

    expect(summary.byCategory.form).toBeDefined();
    expect(summary.byCategory.form?.count).toBe(2);
    expect(summary.byCategory.form?.succeeded).toBe(2);
    expect(summary.byCategory.form?.failed).toBe(0);
    expect(summary.byCategory.form?.meanInitialComposite).toBeCloseTo(0.79, 6);
    expect(summary.byCategory.form?.meanBestComposite).toBeCloseTo(0.94, 6);
    expect(summary.byCategory.form?.meanDelta).toBeCloseTo(0.15, 6);

    expect(summary.byCategory.dashboard).toBeDefined();
    expect(summary.byCategory.dashboard?.count).toBe(2);
    expect(summary.byCategory.dashboard?.succeeded).toBe(1);
    expect(summary.byCategory.dashboard?.failed).toBe(1);
    expect(summary.byCategory.dashboard?.meanInitialComposite).toBeCloseTo(0.5, 6);
    expect(summary.byCategory.dashboard?.meanBestComposite).toBeCloseTo(0.8, 6);
    expect(summary.byCategory.dashboard?.meanDelta).toBeCloseTo(0.3, 6);
    expect(summary.byCategory.dark).toBeUndefined();
  });

  it("reports last-iteration composite and per-grader deltas over applicable graders", () => {
    const base = {
      category: "form",
      source: "synthetic",
      split: "dev",
      status: "ok",
      delta: 0,
      bestIteration: 2,
      iterations: 3,
      stoppedReason: "max_iterations",
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      durationMs: 0,
    } as const;
    const outcomes: BenchCaseOutcome[] = [
      {
        ...base,
        caseId: "syn-0001",
        initialComposite: 0.6,
        bestComposite: 0.8,
        lastComposite: 0.7,
        initialGraders: { visual: 0.3, a11y: 0.3, tokens: 1, components: 1 },
        bestGraders: { visual: 0.31, a11y: 1, tokens: 1, components: 1 },
      },
      {
        ...base,
        caseId: "syn-0002",
        initialComposite: 0.7,
        bestComposite: 0.9,
        lastComposite: 0.9,
        initialGraders: { visual: null, a11y: 0.7, tokens: 0.9, components: 1 },
        bestGraders: { visual: null, a11y: 1, tokens: 1, components: 1 },
      },
    ];

    const summary = summarizeRun(meta, outcomes);
    expect(summary.meanLastComposite).toBeCloseTo(0.8, 6);
    expect(summary.graderDeltas.visual).toEqual({
      count: 1,
      meanInitial: 0.3,
      meanBest: 0.31,
      meanDelta: expect.closeTo(0.01, 6),
    });
    expect(summary.graderDeltas.a11y?.count).toBe(2);
    expect(summary.graderDeltas.a11y?.meanDelta).toBeCloseTo(0.5, 6);
    expect(summary.graderDeltas.tokens?.meanDelta).toBeCloseTo(0.05, 6);
  });

  it("excludes failed drafts from per-grader changes and records why", () => {
    const base = {
      category: "form" as const,
      source: "synthetic" as const,
      split: "dev" as const,
      status: "ok" as const,
      delta: 0,
      bestIteration: 2,
      iterations: 3,
      stoppedReason: "max_iterations" as const,
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
      durationMs: 0,
    };
    const summary = summarizeRun(meta, [
      {
        ...base,
        caseId: "syn-0001",
        initialComposite: 0,
        bestComposite: 0.8,
        initialGraders: { visual: 0, a11y: 0, tokens: 0, components: 0 },
        bestGraders: { visual: 0.4, a11y: 1, tokens: 1, components: 1 },
        initialCompiled: false,
        initialRendered: false,
        bestCompiled: true,
        bestRendered: true,
      },
      {
        ...base,
        caseId: "syn-0002",
        initialComposite: 0.6,
        bestComposite: 0.8,
        initialGraders: { visual: 0.3, a11y: 0.3, tokens: 1, components: 1 },
        bestGraders: { visual: 0.31, a11y: 1, tokens: 1, components: 1 },
        initialCompiled: true,
        initialRendered: true,
        bestCompiled: true,
        bestRendered: true,
      },
    ]);
    expect(summary.graderDeltas.visual).toEqual({
      count: 1,
      meanInitial: 0.3,
      meanBest: 0.31,
      meanDelta: expect.closeTo(0.01, 6),
    });
    expect(summary.graderDeltaExclusions).toEqual({
      included: 1,
      excluded: 1,
      excludedByReason: [{ reason: "initial_compile_failed+initial_render_failed", count: 1 }],
    });
  });

  it("omits last-iteration mean and grader deltas for legacy outcomes", () => {
    const summary = summarizeRun(meta, [
      {
        caseId: "syn-0001",
        category: "form",
        source: "synthetic",
        split: "dev",
        status: "ok",
        initialComposite: 0.6,
        bestComposite: 0.8,
        delta: 0.2,
        bestIteration: 2,
        iterations: 2,
        stoppedReason: "max_iterations",
        usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
        durationMs: 0,
      },
    ]);
    expect(summary.meanLastComposite).toBeUndefined();
    expect(summary.graderDeltas).toEqual({});
  });

  it("returns zero means when all cases fail", () => {
    const outcomes: BenchCaseOutcome[] = [
      {
        caseId: "syn-0001",
        category: "form",
        source: "synthetic",
        split: "dev",
        status: "error",
        error: "timeout",
        durationMs: 1000,
      },
    ];
    const summary = summarizeRun(meta, outcomes);
    expect(summary.casesTotal).toBe(1);
    expect(summary.casesSucceeded).toBe(0);
    expect(summary.casesFailed).toBe(1);
    expect(summary.meanInitialComposite).toBe(0);
    expect(summary.meanBestComposite).toBe(0);
    expect(summary.meanDelta).toBe(0);
    expect(summary.improvedCount).toBe(0);
    expect(summary.targetReachedCount).toBe(0);
    expect(summary.totalUsage).toEqual({ inputTokens: 0, outputTokens: 0, totalTokens: 0 });
    expect(summary.byCategory.form?.meanBestComposite).toBe(0);
  });
});
