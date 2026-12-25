import { describe, expect, it } from "vitest";
import { parseWorkflowCliArgs } from "../src/cli.js";

describe("parseWorkflowCliArgs", () => {
  it("parses required and default flags", () => {
    const parsed = parseWorkflowCliArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--description",
      "Login card",
    ]);

    expect(parsed).toEqual({
      help: false,
      models: ["gemini:gemini-2.5-flash"],
      mode: "benchmark",
      description: "Login card",
      viewport: { w: 1280, h: 800 },
      colorScheme: "light",
      maxIterations: 3,
      targetScore: 0.98,
      local: false,
      supportsVision: true,
    });
  });

  it("parses repeated --model and all optional flags", () => {
    const parsed = parseWorkflowCliArgs([
      "--model",
      "gemini:gemini-2.5-flash",
      "--model",
      "groq:llama-3.3-70b-versatile",
      "--mode",
      "app",
      "--screenshot",
      "./target.png",
      "--viewport",
      "1440x900",
      "--color-scheme",
      "dark",
      "--max-iterations",
      "5",
      "--target-score",
      "0.95",
      "--local",
      "--no-vision",
      "--out",
      "./artifacts/run-1",
    ]);

    expect(parsed).toEqual({
      help: false,
      models: ["gemini:gemini-2.5-flash", "groq:llama-3.3-70b-versatile"],
      mode: "app",
      screenshot: "./target.png",
      viewport: { w: 1440, h: 900 },
      colorScheme: "dark",
      maxIterations: 5,
      targetScore: 0.95,
      local: true,
      supportsVision: false,
      out: "./artifacts/run-1",
    });
  });

  it("returns help=true for --help and -h without requiring other flags", () => {
    expect(parseWorkflowCliArgs(["--help"]).help).toBe(true);
    expect(parseWorkflowCliArgs(["-h"]).help).toBe(true);
  });

  it("rejects missing --model", () => {
    expect(() => parseWorkflowCliArgs(["--description", "Login card"])).toThrow(/--model/);
  });

  it("rejects missing both --description and --screenshot", () => {
    expect(() => parseWorkflowCliArgs(["--model", "gemini:gemini-2.5-flash"])).toThrow(
      /--description.*--screenshot/,
    );
  });

  it("rejects invalid --viewport", () => {
    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--viewport",
        "wide",
      ]),
    ).toThrow(/--viewport/);

    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--viewport",
        "0x800",
      ]),
    ).toThrow(/--viewport/);
  });

  it("rejects invalid --mode", () => {
    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--mode",
        "production",
      ]),
    ).toThrow(/--mode/);
  });

  it("rejects invalid --color-scheme, --max-iterations, and --target-score", () => {
    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--color-scheme",
        "sepia",
      ]),
    ).toThrow(/--color-scheme/);

    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--max-iterations",
        "0",
      ]),
    ).toThrow(/--max-iterations/);

    expect(() =>
      parseWorkflowCliArgs([
        "--model",
        "gemini:gemini-2.5-flash",
        "--description",
        "Card",
        "--target-score",
        "1.5",
      ]),
    ).toThrow(/--target-score/);
  });
});
