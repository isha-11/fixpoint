import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGrader, type GradeReport, type Grader } from "@fixpoint/graders";
import {
  BudgetTracker,
  createProviderRegistry,
  type ProviderRegistry,
  parseModelSpec,
} from "@fixpoint/providers";
import type { GenerateCallInput, ModelCaller } from "@fixpoint/workflow";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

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
import { DATASETS_DIR, repoRelative } from "../src/paths.js";
import { parseGitPorcelain, requireDockerDigest } from "../src/provenance.js";
import { createCallerForBenchRun, parseBenchRunArgs } from "../src/run.js";

const SHARED_TSX = "export default function Shared() { return <main>SHARED_DRAFT_MARKER</main>; }";
const REPAIR_TSX = "export default function Repair() { return <main>REPAIR_DRAFT</main>; }";
const RESAMPLE_TSX = "export default function Resample() { return <main>RESAMPLE_DRAFT</main>; }";
const PNG = Buffer.from("fake-png");

const SYN_0074 = {
  id: "syn-0074",
  source: "synthetic" as const,
  split: "dev" as const,
  category: "form" as const,
  input: { description: "A settings form.", viewport: { w: 1280, h: 800 } },
  license: { spdx: "CC-BY-4.0" },
  reviewed: false,
  tags: [] as string[],
};

const SYN_0041 = {
  ...SYN_0074,
  id: "syn-0041",
  input: { description: "A card.", viewport: { w: 1280, h: 800 } },
};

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
  gatedBy?: "compile" | "render" | "content";
}): GradeReport {
  const compile = opts.compile ?? true;
  const render = opts.render ?? true;
  const a11y = opts.a11y ?? true;
  const visual = opts.visual ?? 0.4;
  const gatedBy = opts.gatedBy ?? (!compile ? "compile" : !render ? "render" : undefined);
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

function pairedMeta(overrides: Partial<PairedRunMeta> = {}): PairedRunMeta {
  return {
    gitCommit: "abc",
    gitDirty: false,
    gitDirtyFiles: [],
    dockerImage: null,
    dockerImageDigest: null,
    model: "gemini:gemini-2.5-flash",
    datasetVersion: "v0.1.0",
    split: "dev",
    final: false,
    paired: true,
    repeats: 1,
    maxIterations: 3,
    temperature: 0.8,
    repairTemperature: 0.8,
    resampleTemperature: 0.8,
    targetScore: 0.98,
    renderMode: "local",
    official: false,
    graderVersion: "test",
    supportsVision: true,
    delayMs: 0,
    bootstrapSeed: 20261225,
    bootstrapSamples: 50,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:01:00.000Z",
    ...overrides,
  };
}

function usage(totalTokens: number) {
  return { inputTokens: totalTokens, outputTokens: 0, totalTokens };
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

  it("does not let empty pages pass primary, and does not treat a crashed page as a11y-clean", () => {
    const empty = passSnapshot(
      fakeReport({ compile: true, render: true, a11y: true, gatedBy: "content", composite: 0 }),
    );
    expect(empty.compiles).toBe(true);
    expect(empty.renders).toBe(true);
    expect(empty.a11yClean).toBe(true);
    expect(empty.primary).toBe(false);

    const crashed = passSnapshot(
      fakeReport({ compile: true, render: false, a11y: true, composite: 0 }),
    );
    expect(crashed.renders).toBe(false);
    expect(crashed.a11yClean).toBe(false);
    expect(crashed.primary).toBe(false);

    const clean = passSnapshot(fakeReport({}));
    expect(clean.primary).toBe(true);
  });

  it("bootstraps by case, keeps repeats together, and is reproducible", () => {
    const cases = [
      {
        caseId: "syn-0074",
        repeats: [
          { repairPrimary: true, resamplePrimary: false },
          { repairPrimary: true, resamplePrimary: false },
          { repairPrimary: true, resamplePrimary: true },
          { repairPrimary: true, resamplePrimary: false },
        ],
      },
      {
        caseId: "real-0001",
        repeats: [
          { repairPrimary: false, resamplePrimary: true },
          { repairPrimary: false, resamplePrimary: true },
          { repairPrimary: false, resamplePrimary: false },
          { repairPrimary: false, resamplePrimary: true },
        ],
      },
    ];
    const drawn = drawCaseClusters(cases, mulberry32(7));
    expect(drawn).toHaveLength(2);
    for (const cluster of drawn) {
      expect(cluster.repeats).toHaveLength(4);
      const original = cases.find((c) => c.caseId === cluster.caseId);
      expect(cluster.repeats).toEqual(original?.repeats);
    }

    const a = pairedCaseBootstrap(cases, { seed: 20261225, samples: 2000 });
    const b = pairedCaseBootstrap(cases, { seed: 20261225, samples: 2000 });
    expect(a).toEqual(b);
    expect(a.unit).toBe("case");
    expect(a.repeatsKeptTogether).toBe(true);

    const rows = cases.flatMap((c, caseIndex) =>
      c.repeats.map((repeat, repeatIndex) => ({
        caseId: `${c.caseId}-r${caseIndex}-${repeatIndex}`,
        repeats: [repeat],
      })),
    );
    const rowLevel = pairedCaseBootstrap(rows, { seed: 20261225, samples: 2000 });
    expect(a.estimate).toBeCloseTo(0, 6);
    // Case clustering keeps each case's four mixed repeats together: 95% CI [-0.75, 0.75].
    expect(a.ciLow).toBeCloseTo(-0.75, 6);
    expect(a.ciHigh).toBeCloseTo(0.75, 6);
    // Treating the eight repeats as independent rows shrinks the interval to [-0.625, 0.625].
    expect(rowLevel.ciLow).toBeCloseTo(-0.625, 6);
    expect(rowLevel.ciHigh).toBeCloseTo(0.625, 6);
    expect([a.ciLow, a.ciHigh]).not.toEqual([rowLevel.ciLow, rowLevel.ciHigh]);
  });
});

function registryCapturingTemperature(seen: number[]): ProviderRegistry {
  return {
    budgetTracker: new BudgetTracker({ budgetUsd: 10 }),
    resolve(rawSpec: string) {
      return {
        spec: parseModelSpec(rawSpec),
        isPaid: false,
        pricing: { inputPerMillionUsd: 0, outputPerMillionUsd: 0 },
        model: {
          specificationVersion: "v4",
          provider: "test",
          modelId: "fake",
          supportedUrls: {},
          doGenerate: async (opts: { temperature?: number }) => {
            if (opts.temperature !== undefined) seen.push(opts.temperature);
            return {
              content: [{ type: "text", text: "ok" }],
              finishReason: { unified: "stop", raw: "stop" },
              usage: {
                inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
                outputTokens: { total: 1, text: 1, reasoning: undefined },
              },
              warnings: [],
            };
          },
          doStream: async () => {
            throw new Error("stream unused");
          },
        } as never,
      };
    },
  };
}

describe("paired CLI temperature", () => {
  it("sends the parsed paired temperature through to the model call", async () => {
    const seen: number[] = [];
    const registry = registryCapturingTemperature(seen);

    const defaults = parseBenchRunArgs(["--model", "local:fake-model", "--paired"]);
    expect(defaults.temperature).toBe(0.8);
    const defaultCaller = createCallerForBenchRun(defaults, registry);
    await defaultCaller({
      system: "sys",
      messages: [{ role: "user", content: "Build a form." }],
    });
    expect(seen).toEqual([0.8]);

    const custom = parseBenchRunArgs([
      "--model",
      "local:fake-model",
      "--paired",
      "--temperature",
      "0.37",
    ]);
    const customCaller = createCallerForBenchRun(custom, registry);
    await customCaller({
      system: "sys",
      messages: [{ role: "user", content: "Build a form." }],
    });
    expect(seen).toEqual([0.8, 0.37]);
  });
});

describe("paired repeats persistence", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
    dirs.length = 0;
  });

  async function localGrader() {
    return createGrader({ render: { mode: "local" } });
  }

  function runArgs(outDir: string, extra: string[] = []) {
    return parseBenchRunArgs([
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
      ...extra,
    ]);
  }

  it("stores every repeat separately and refuses to overwrite", async () => {
    const grader = await localGrader();
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      };
    };
    const gradeFn = async () => ({ report: fakeReport({ composite: 0.4 }), screenshot: PNG });
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-"));
    dirs.push(outDir);

    const args = runArgs(outDir);
    const summary = await runPairedBenchmark({
      args,
      selectedCases: [SYN_0074],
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

    const callsAfterFirst = n;
    await expect(
      runPairedBenchmark({
        args,
        selectedCases: [SYN_0074],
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
    expect(n).toBe(callsAfterFirst);
  });

  it("stops before any model call if a target repeat folder exists and writes no summary", async () => {
    const grader = await localGrader();
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      };
    };
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-exist-"));
    dirs.push(outDir);
    mkdirSync(join(outDir, "cases", "syn-0074", repeatDirName(1)), { recursive: true });

    await expect(
      runPairedBenchmark({
        args: runArgs(outDir),
        selectedCases: [SYN_0074],
        datasetDir: join(DATASETS_DIR, "v0.1.0"),
        outDir,
        renderMode: "local",
        grader,
        caller,
        registry: createProviderRegistry(),
        startedAt: new Date(),
        gradeFn: async () => ({ report: fakeReport({}) }),
      }),
    ).rejects.toThrow(/Refusing to overwrite/);
    expect(n).toBe(0);
    expect(existsSync(join(outDir, "summary.json"))).toBe(false);
  });

  it("saves a screenshot for every rendered candidate in both arms and records the path", async () => {
    const grader = await localGrader();
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      };
    };
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-shots-"));
    dirs.push(outDir);
    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--cases",
      "syn-0074",
      "--local",
      "--max-iterations",
      "2",
      "--out",
      outDir,
    ]);

    await runPairedBenchmark({
      args,
      selectedCases: [SYN_0074],
      datasetDir: join(DATASETS_DIR, "v0.1.0"),
      outDir,
      renderMode: "local",
      grader,
      caller,
      registry: createProviderRegistry(),
      startedAt: new Date(),
      gradeFn: async () => ({ report: fakeReport({ composite: 0.4 }), screenshot: PNG }),
    });

    const caseDir = join(outDir, "cases", "syn-0074", repeatDirName(1));
    for (const rel of [
      ["shared", "iter-1.png"],
      ["repair", "iter-1.png"],
      ["repair", "iter-2.png"],
      ["resample", "iter-1.png"],
      ["resample", "iter-2.png"],
    ] as const) {
      expect(existsSync(join(caseDir, rel[0], rel[1]))).toBe(true);
    }

    const repairTrace = JSON.parse(readFileSync(join(caseDir, "repair", "trace.json"), "utf8")) as {
      steps: { iteration: number; screenshotPath: string; report: { screenshotPath: string } }[];
    };
    const resampleTrace = JSON.parse(
      readFileSync(join(caseDir, "resample", "trace.json"), "utf8"),
    ) as {
      steps: { iteration: number; screenshotPath: string; report: { screenshotPath: string } }[];
    };
    expect(repairTrace.steps[0]?.screenshotPath).toBe(
      repoRelative(join(caseDir, "repair", "iter-1.png")),
    );
    expect(repairTrace.steps[1]?.report.screenshotPath).toBe(
      repoRelative(join(caseDir, "repair", "iter-2.png")),
    );
    expect(resampleTrace.steps[1]?.report.screenshotPath).toBe(
      repoRelative(join(caseDir, "resample", "iter-2.png")),
    );
    expect(repairTrace.steps[1]?.report.screenshotPath).not.toContain("shared/iter-1.png");
  });

  it("excludes infrastructure errors from metrics, saves finished candidates, and counts their tokens", async () => {
    const grader = await localGrader();
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      if (n === 6) {
        throw new Error("HTTP 429 rate limited");
      }
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 },
      };
    };
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-infra-"));
    dirs.push(outDir);
    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--cases",
      "syn-0074,syn-0041",
      "--max-iterations",
      "2",
      "--local",
      "--out",
      outDir,
    ]);
    const errors: string[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((msg?: unknown) => {
      errors.push(String(msg));
    });

    const summary = await runPairedBenchmark({
      args,
      selectedCases: [SYN_0074, SYN_0041],
      datasetDir: join(DATASETS_DIR, "v0.1.0"),
      outDir,
      renderMode: "local",
      grader,
      caller,
      registry: createProviderRegistry(),
      startedAt: new Date(),
      gradeFn: async () => ({ report: fakeReport({ composite: 0.4 }), screenshot: PNG }),
    });
    spy.mockRestore();

    expect(summary.incomplete).toBe(true);
    expect(summary.infrastructureErrors.count).toBe(1);
    expect(summary.infrastructureErrors.reasons[0]?.reason).toMatch(/429/);
    expect(summary.observations).toBe(2);
    expect(summary.observationsIncluded).toBe(1);
    expect(summary.passRates.repair.overall.best.primary.n).toBe(1);
    expect(summary.passRates.resample.overall.best.primary.n).toBe(1);
    expect(errors.some((line) => line.includes("INCOMPLETE"))).toBe(true);

    const failed = summary.cases.find((row) => row.status === "error");
    expect(failed?.sharedDraft).toBeDefined();
    expect(failed?.spentUsage?.totalTokens).toBeGreaterThan(0);
    expect(summary.tokenUsage.runTotal.totalTokens).toBeGreaterThan(
      summary.cases.find((row) => row.status === "ok")?.spentUsage?.totalTokens ?? 0,
    );
    expect(
      existsSync(
        join(outDir, "cases", failed?.caseId ?? "", repeatDirName(1), "shared", "iter-1.tsx"),
      ),
    ).toBe(true);
  });

  it("still counts a compile failure as a model failure", async () => {
    const grader = await localGrader();
    const caller: ModelCaller = async () => ({
      text: `\`\`\`tsx\nexport default function C() { return <main>BROKEN</main>; }\n\`\`\``,
      usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
    });
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-compile-"));
    dirs.push(outDir);
    const args = parseBenchRunArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--paired",
      "--cases",
      "syn-0074",
      "--max-iterations",
      "1",
      "--local",
      "--out",
      outDir,
    ]);

    const summary = await runPairedBenchmark({
      args,
      selectedCases: [SYN_0074],
      datasetDir: join(DATASETS_DIR, "v0.1.0"),
      outDir,
      renderMode: "local",
      grader,
      caller,
      registry: createProviderRegistry(),
      startedAt: new Date(),
      gradeFn: async () => ({
        report: fakeReport({ compile: false, render: false, a11y: false, composite: 0 }),
      }),
    });

    expect(summary.incomplete).toBe(false);
    expect(summary.cases[0]?.status).toBe("ok");
    expect(summary.passRates.repair.overall.best.n).toBe(1);
    expect(summary.passRates.repair.overall.best.primary.count).toBe(0);
    expect(summary.passRates.repair.overall.best.compiles.count).toBe(0);
  });

  it("refuses to start a Docker-mode run when the image digest cannot be read", async () => {
    const grader = await localGrader();
    let n = 0;
    const caller: ModelCaller = async () => {
      n++;
      return {
        text: `\`\`\`tsx\nexport default function C() { return <main>CALL_${n}</main>; }\n\`\`\``,
        usage: { inputTokens: 1, outputTokens: 1, totalTokens: 2 },
      };
    };
    const outDir = mkdtempSync(join(tmpdir(), "fixpoint-paired-digest-"));
    dirs.push(outDir);
    await expect(
      runPairedBenchmark({
        args: parseBenchRunArgs([
          "--model",
          "gemini:gemini-2.5-flash",
          "--paired",
          "--cases",
          "syn-0074",
          "--out",
          outDir,
        ]),
        selectedCases: [SYN_0074],
        datasetDir: join(DATASETS_DIR, "v0.1.0"),
        outDir,
        renderMode: "docker",
        grader,
        caller,
        registry: createProviderRegistry(),
        startedAt: new Date(),
        provenance: {
          gitCommit: "abc",
          gitDirty: false,
          gitDirtyFiles: [],
          dockerImage: "fixpoint-render",
          dockerImageDigest: null,
        },
      }),
    ).rejects.toThrow(/digest could not be read/);
    expect(n).toBe(0);
    expect(existsSync(join(outDir, "summary.json"))).toBe(false);
  });
});

describe("paired summary reporting", () => {
  it("reports synthetic and real separately and lists real cases by app", () => {
    const meta = pairedMeta();
    const okPass = passSnapshot(fakeReport({}));
    const shared = {
      iteration: 1,
      phase: "generate" as const,
      tsx: "a",
      report: fakeReport({}),
      usage: usage(3),
      durationMs: 1,
      pass: okPass,
      screenshotPath: "",
    };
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
      sharedDraft: { ...shared, report: fakeReport({ caseId }) },
      repair: {
        arm: "repair",
        temperature: 0.8,
        iterationsUsed: 3,
        stoppedReason: "max_iterations",
        bestIteration: 2,
        usage: usage(9),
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
            screenshotPath: "",
          },
          {
            iteration: 2,
            phase: "repair",
            tsx: "b",
            report: fakeReport({ caseId, visual: 0.5 }),
            durationMs: 1,
            pass: okPass,
            screenshotPath: "",
          },
        ],
      },
      resample: {
        arm: "resample",
        temperature: 0.8,
        iterationsUsed: 3,
        stoppedReason: "max_iterations",
        bestIteration: 1,
        usage: usage(7),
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
            screenshotPath: "",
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
    // Each pair: repair 9 + resample 7 - shared 3 = 13; two pairs = 26.
    expect(summary.tokenUsage.sharedFirstDraft.totalTokens).toBe(6);
    expect(summary.tokenUsage.repairArm.totalTokens).toBe(18);
    expect(summary.tokenUsage.resampleArm.totalTokens).toBe(14);
    expect(summary.tokenUsage.runTotal.totalTokens).toBe(26);
  });

  it("excludes infrastructure-error pairs from pass rates, bootstrap, composites, and grader changes", () => {
    const okPass = passSnapshot(fakeReport({}));
    const ok: PairedCaseRepeatResult = {
      caseId: "syn-0074",
      repeat: 1,
      category: "form",
      source: "synthetic",
      split: "dev",
      status: "ok",
      durationMs: 1,
      repair: {
        arm: "repair",
        temperature: 0.8,
        iterationsUsed: 1,
        stoppedReason: "max_iterations",
        bestIteration: 1,
        usage: usage(4),
        initial: okPass,
        best: okPass,
        last: okPass,
        initialComposite: 0.7,
        bestComposite: 0.7,
        lastComposite: 0.7,
        steps: [
          {
            iteration: 1,
            phase: "generate",
            tsx: "a",
            report: fakeReport({}),
            durationMs: 1,
            pass: okPass,
            screenshotPath: "",
          },
        ],
      },
      resample: {
        arm: "resample",
        temperature: 0.8,
        iterationsUsed: 1,
        stoppedReason: "max_iterations",
        bestIteration: 1,
        usage: usage(4),
        initial: okPass,
        best: okPass,
        last: okPass,
        initialComposite: 0.7,
        bestComposite: 0.7,
        lastComposite: 0.7,
        steps: [
          {
            iteration: 1,
            phase: "generate",
            tsx: "a",
            report: fakeReport({}),
            durationMs: 1,
            pass: okPass,
            screenshotPath: "",
          },
        ],
      },
    };
    const errored: PairedCaseRepeatResult = {
      caseId: "syn-0041",
      repeat: 1,
      category: "form",
      source: "synthetic",
      split: "dev",
      status: "error",
      error: "render harness failed: boom",
      durationMs: 1,
      spentUsage: usage(5),
    };
    const summary = summarizePairedRun(pairedMeta(), [ok, errored]);
    expect(summary.incomplete).toBe(true);
    expect(summary.infrastructureErrors).toEqual({
      count: 1,
      reasons: [{ reason: "render harness failed: boom", count: 1 }],
    });
    expect(summary.passRates.repair.overall.best.primary).toEqual({ count: 1, n: 1, pct: 1 });
    expect(summary.composite.repair.overall.meanBest).toBeCloseTo(0.7, 6);
    expect(summary.graderChanges.repair.included).toBe(1);
    expect(summary.tokenUsage.runTotal.totalTokens).toBe(4 + 4 + 5);
  });
});

describe("provenance helpers", () => {
  it("parses dirty file paths from git porcelain output", () => {
    expect(parseGitPorcelain("?? apps/web/public/\n M scripts/bench/src/paired.ts\n")).toEqual([
      "apps/web/public/",
      "scripts/bench/src/paired.ts",
    ]);
  });

  it("requires a Docker digest only in Docker mode", () => {
    expect(() => requireDockerDigest("local", null)).not.toThrow();
    expect(() => requireDockerDigest("docker", "sha256:abc")).not.toThrow();
    expect(() => requireDockerDigest("docker", null)).toThrow(/digest could not be read/);
  });
});
