import {
  BudgetExceededError,
  createProviderRegistry,
  FallbackNotAllowedError,
} from "@fixpoint/providers";
import { describe, expect, it, vi } from "vitest";
import { createProviderCaller } from "../src/provider-caller.js";
import type { GenerateCallInput } from "../src/types.js";

const SAMPLE_INPUT: GenerateCallInput = {
  system: "You are a UI generator.",
  messages: [{ role: "user", content: "Build a login form." }],
};

describe("createProviderCaller", () => {
  it("records paid-reference usage into registry.budgetTracker and throws BudgetExceededError when cap is exceeded", async () => {
    const registry = createProviderRegistry({
      env: {
        PAID_REFERENCE: "1",
        PAID_REFERENCE_API_KEY: "sk-test",
        PAID_REFERENCE_BUDGET_USD: "0.01",
      },
      pricing: {
        "gpt-4o": { inputPerMillionUsd: 10, outputPerMillionUsd: 20 },
      },
    });

    const caller = createProviderCaller({
      specs: ["paid-reference:gpt-4o"],
      mode: "benchmark",
      registry,
      invokeModel: async () => ({
        text: "export default function App() { return <div />; }",
        usage: { inputTokens: 500, outputTokens: 100, totalTokens: 600 },
      }),
    });

    // 500/1e6 * 10 + 100/1e6 * 20 = 0.005 + 0.002 = 0.007 USD (within 0.01 cap)
    const first = await caller(SAMPLE_INPUT);
    expect(first.text).toContain("export default function App");
    expect(registry.budgetTracker.records).toHaveLength(1);
    expect(registry.budgetTracker.spentUsd).toBeCloseTo(0.007, 8);

    // Second call adds another 0.007 USD => 0.014 USD > 0.01 cap
    await expect(caller(SAMPLE_INPUT)).rejects.toThrow(BudgetExceededError);
    expect(registry.budgetTracker.records).toHaveLength(2);
    expect(registry.budgetTracker.spentUsd).toBeCloseTo(0.014, 8);
  });

  it("rejects multiple specs in benchmark mode with FallbackNotAllowedError", async () => {
    const registry = createProviderRegistry({
      env: {
        GEMINI_API_KEY: "gem-key",
        GROQ_API_KEY: "groq-key",
      },
    });

    const invokeModel = vi.fn();
    const caller = createProviderCaller({
      specs: ["gemini:gemini-2.5-flash", "groq:llama-3.3-70b-versatile"],
      mode: "benchmark",
      registry,
      invokeModel,
    });

    await expect(caller(SAMPLE_INPUT)).rejects.toThrow(FallbackNotAllowedError);
    expect(invokeModel).not.toHaveBeenCalled();
  });

  it("falls back in app mode when the first spec fails and invokes onFallback", async () => {
    const registry = createProviderRegistry({
      env: {
        GEMINI_API_KEY: "gem-key",
        GROQ_API_KEY: "groq-key",
      },
    });

    const onFallback = vi.fn();
    const primaryError = new Error("429 rate limited");
    const invokeModel = vi.fn(async (resolved) => {
      if (resolved.spec.provider === "gemini") {
        throw primaryError;
      }
      return {
        text: "export default function App() { return <main>ok</main>; }",
        usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
      };
    });

    const caller = createProviderCaller({
      specs: ["gemini:gemini-2.5-flash", "groq:llama-3.3-70b-versatile"],
      mode: "app",
      registry,
      onFallback,
      invokeModel,
    });

    const result = await caller(SAMPLE_INPUT);
    expect(result.text).toContain("<main>ok</main>");
    expect(invokeModel).toHaveBeenCalledTimes(2);
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(onFallback).toHaveBeenCalledWith("gemini:gemini-2.5-flash", primaryError);
    expect(registry.budgetTracker.records).toHaveLength(0);
  });
});
