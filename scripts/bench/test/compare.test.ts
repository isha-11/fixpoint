import { describe, expect, it } from "vitest";
import {
  type CompareCaseRow,
  type CompareMeta,
  parseBenchCompareArgs,
  summarizeComparison,
} from "../src/compare.js";

describe("parseBenchCompareArgs", () => {
  it("parses defaults with only --model", () => {
    const args = parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash"]);
    expect(args).toEqual({
      help: false,
      model: "gemini:gemini-2.5-flash",
      split: "dev",
      final: false,
      smoke: false,
      budget: 3,
      targetScore: 0.98,
      delayMs: 0,
      local: false,
      supportsVision: true,
      agentScreenshot: true,
    });
  });

  it("parses all flags including --budget", () => {
    const args = parseBenchCompareArgs([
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
      "--budget",
      "4",
      "--target-score",
      "0.95",
      "--delay-ms",
      "2000",
      "--local",
      "--no-vision",
      "--no-agent-screenshot",
      "--out",
      "evals/results/compare-custom",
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
      budget: 4,
      targetScore: 0.95,
      delayMs: 2000,
      local: true,
      supportsVision: false,
      agentScreenshot: false,
      out: "evals/results/compare-custom",
    });
  });

  it("parses --smoke and rejects combining --smoke with --cases", () => {
    const args = parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--smoke"]);
    expect(args.smoke).toBe(true);
    expect(args.caseIds).toBeUndefined();

    expect(() =>
      parseBenchCompareArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--smoke",
        "--cases",
        "syn-0001",
      ]),
    ).toThrow(/Cannot combine --smoke with --cases/i);
  });

  it("handles --help and -h without requiring --model", () => {
    expect(parseBenchCompareArgs(["--help"]).help).toBe(true);
    expect(parseBenchCompareArgs(["-h"]).help).toBe(true);
  });

  it("throws validation errors for missing --model or invalid flag values", () => {
    expect(() => parseBenchCompareArgs([])).toThrow(/Missing required --model/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--budget", "0"]),
    ).toThrow(/Invalid --budget/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--budget", "abc"]),
    ).toThrow(/Invalid --budget/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--split", "unknown"]),
    ).toThrow(/Invalid --split/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--category", "nope"]),
    ).toThrow(/Invalid --category/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--source", "other"]),
    ).toThrow(/Invalid --source/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--target-score", "1.5"]),
    ).toThrow(/Invalid --target-score/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--delay-ms=-5"]),
    ).toThrow(/Invalid --delay-ms/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--limit", "0"]),
    ).toThrow(/Invalid --limit/i);

    expect(() =>
      parseBenchCompareArgs(["--model", "gemini:gemini-2.5-flash", "--cases", " , "]),
    ).toThrow(/Invalid --cases/i);
  });
});

describe("summarizeComparison", () => {
  const meta: CompareMeta = {
    model: "gemini:gemini-2.5-flash",
    datasetVersion: "v0.1.0",
    split: "dev",
    final: false,
    budget: 3,
    targetScore: 0.98,
    renderMode: "local",
    official: false,
    graderVersion: "test",
    supportsVision: true,
    agentScreenshot: true,
    delayMs: 0,
    startedAt: "2026-01-01T00:00:00.000Z",
    finishedAt: "2026-01-01T00:01:00.000Z",
  };

  function makeOkRow(
    caseId: string,
    fixedComposite: number,
    agentComposite: number,
    fixedTokens = 1000,
    agentTokens = 1200,
    fixedDurationMs = 2000,
    agentDurationMs = 2500,
  ): CompareCaseRow {
    return {
      caseId,
      category: "form",
      source: "synthetic",
      split: "dev",
      fixed: {
        status: "ok",
        composite: fixedComposite,
        initialComposite: fixedComposite,
        iterations: 2,
        stoppedReason: "max_iterations",
        usage: {
          inputTokens: Math.round(fixedTokens * 0.7),
          outputTokens: Math.round(fixedTokens * 0.3),
          totalTokens: fixedTokens,
        },
        durationMs: fixedDurationMs,
      },
      agent: {
        status: "ok",
        composite: agentComposite,
        evaluations: 2,
        llmCalls: 3,
        toolCalls: 3,
        stoppedReason: "max_iterations",
        usage: {
          inputTokens: Math.round(agentTokens * 0.7),
          outputTokens: Math.round(agentTokens * 0.3),
          totalTokens: agentTokens,
        },
        durationMs: agentDurationMs,
      },
      diff: agentComposite - fixedComposite,
    };
  }

  it("computes agent_wins verdict, win/tie/loss counts, and token/duration totals", () => {
    const rows: CompareCaseRow[] = [
      makeOkRow("syn-0001", 0.8, 0.9, 1000, 1500, 2000, 3000), // agent +0.10 -> agent win
      makeOkRow("syn-0002", 0.85, 0.852, 800, 1100, 1500, 2200), // +0.002 -> tie (< 0.005)
      makeOkRow("syn-0003", 0.9, 0.88, 1200, 1400, 2500, 2800), // -0.02 -> fixed win
    ];

    const summary = summarizeComparison(meta, rows);
    expect(summary.casesTotal).toBe(3);
    expect(summary.casesCompared).toBe(3);
    expect(summary.fixedMeanComposite).toBeCloseTo((0.8 + 0.85 + 0.9) / 3, 6);
    expect(summary.agentMeanComposite).toBeCloseTo((0.9 + 0.852 + 0.88) / 3, 6);
    expect(summary.agentMinusFixed).toBeCloseTo(
      summary.agentMeanComposite - summary.fixedMeanComposite,
      6,
    );
    expect(summary.agentWins).toBe(1);
    expect(summary.ties).toBe(1);
    expect(summary.fixedWins).toBe(1);
    expect(summary.fixedTotalTokens).toBe(3000);
    expect(summary.agentTotalTokens).toBe(4000);
    expect(summary.fixedTotalEvaluations).toBe(6);
    expect(summary.agentTotalEvaluations).toBe(6);
    expect(summary.fixedTotalDurationMs).toBe(6000);
    expect(summary.agentTotalDurationMs).toBe(8000);
    expect(summary.verdict).toBe("agent_wins");
  });

  it("computes fixed_wins verdict when fixed beats agent by >= 0.01", () => {
    const rows: CompareCaseRow[] = [
      makeOkRow("syn-0001", 0.92, 0.86),
      makeOkRow("syn-0002", 0.9, 0.88),
    ];

    const summary = summarizeComparison(meta, rows);
    expect(summary.agentMinusFixed).toBeCloseTo(-0.04, 6);
    expect(summary.fixedWins).toBe(2);
    expect(summary.agentWins).toBe(0);
    expect(summary.ties).toBe(0);
    expect(summary.verdict).toBe("fixed_wins");
  });

  it("computes tie verdict when |agentMinusFixed| < 0.01 and skips errored rows from means", () => {
    const rows: CompareCaseRow[] = [
      makeOkRow("syn-0001", 0.88, 0.884, 1000, 1100, 2000, 2100), // diff=+0.004 -> tie
      {
        caseId: "syn-0002",
        category: "form",
        source: "synthetic",
        split: "dev",
        fixed: {
          status: "ok",
          composite: 0.9,
          initialComposite: 0.9,
          iterations: 1,
          stoppedReason: "max_iterations",
          usage: { inputTokens: 300, outputTokens: 200, totalTokens: 500 },
          durationMs: 1000,
        },
        agent: {
          status: "error",
          error: "HTTP 429",
          durationMs: 400,
        },
      },
    ];

    const summary = summarizeComparison(meta, rows);
    expect(summary.casesTotal).toBe(2);
    expect(summary.casesCompared).toBe(1);
    expect(summary.fixedMeanComposite).toBeCloseTo(0.88, 6);
    expect(summary.agentMeanComposite).toBeCloseTo(0.884, 6);
    expect(summary.agentMinusFixed).toBeCloseTo(0.004, 6);
    expect(summary.ties).toBe(1);
    expect(summary.agentWins).toBe(0);
    expect(summary.fixedWins).toBe(0);
    expect(summary.fixedTotalTokens).toBe(1500);
    expect(summary.agentTotalTokens).toBe(1100);
    expect(summary.fixedTotalDurationMs).toBe(3000);
    expect(summary.agentTotalDurationMs).toBe(2500);
    expect(summary.verdict).toBe("tie");
  });
});
