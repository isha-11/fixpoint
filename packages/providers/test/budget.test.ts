import { describe, expect, it } from "vitest";
import {
  BudgetExceededError,
  BudgetTracker,
  DEFAULT_PAID_FALLBACK_PRICING,
  DEFAULT_PRICING,
  estimateCostUsd,
  parseModelSpec,
  resolveModelPricing,
  ZERO_PRICING,
} from "../src/index.js";

describe("estimateCostUsd", () => {
  it("computes USD cost from per-million token pricing", () => {
    const cost = estimateCostUsd(
      { inputTokens: 500_000, outputTokens: 250_000 },
      { inputPerMillionUsd: 2, outputPerMillionUsd: 8 },
    );
    expect(cost).toBeCloseTo(3.0, 10);
  });

  it("returns 0 for zero pricing or zero tokens", () => {
    expect(estimateCostUsd({ inputTokens: 100_000, outputTokens: 50_000 }, ZERO_PRICING)).toBe(0);
    expect(
      estimateCostUsd(
        { inputTokens: 0, outputTokens: 0 },
        { inputPerMillionUsd: 10, outputPerMillionUsd: 30 },
      ),
    ).toBe(0);
  });

  it("rejects negative or non-finite values", () => {
    expect(() => estimateCostUsd({ inputTokens: -1, outputTokens: 0 }, ZERO_PRICING)).toThrow(
      RangeError,
    );
    expect(() =>
      estimateCostUsd({ inputTokens: 0, outputTokens: Number.NaN }, ZERO_PRICING),
    ).toThrow(RangeError);
    expect(() =>
      estimateCostUsd(
        { inputTokens: 10, outputTokens: 10 },
        { inputPerMillionUsd: -1, outputPerMillionUsd: 0 },
      ),
    ).toThrow(RangeError);
  });
});

describe("resolveModelPricing", () => {
  it("returns zero pricing for free and local providers by default", () => {
    expect(resolveModelPricing(parseModelSpec("gemini:gemini-2.5-flash"))).toEqual(ZERO_PRICING);
    expect(resolveModelPricing(parseModelSpec("groq:llama-3.3-70b-versatile"))).toEqual(
      ZERO_PRICING,
    );
    expect(
      resolveModelPricing(parseModelSpec("openrouter:qwen/qwen2.5-vl-72b-instruct:free")),
    ).toEqual(ZERO_PRICING);
    expect(resolveModelPricing(parseModelSpec("local:qwen2.5-coder:14b"))).toEqual(ZERO_PRICING);
  });

  it("uses DEFAULT_PRICING for known paid-reference models and fallback for unknown ones", () => {
    expect(resolveModelPricing(parseModelSpec("paid-reference:gpt-4o"))).toEqual(
      DEFAULT_PRICING["gpt-4o"],
    );
    expect(resolveModelPricing(parseModelSpec("paid-reference:unknown-frontier-v9"))).toEqual(
      DEFAULT_PAID_FALLBACK_PRICING,
    );
  });

  it("applies custom pricing overrides by full spec or modelId", () => {
    const bySpec = { inputPerMillionUsd: 1, outputPerMillionUsd: 2 };
    const byModelId = { inputPerMillionUsd: 3, outputPerMillionUsd: 4 };

    expect(
      resolveModelPricing(parseModelSpec("paid-reference:gpt-4o"), {
        "paid-reference:gpt-4o": bySpec,
        "gpt-4o": byModelId,
      }),
    ).toEqual(bySpec);

    expect(
      resolveModelPricing(parseModelSpec("paid-reference:gpt-4o"), {
        "gpt-4o": byModelId,
      }),
    ).toEqual(byModelId);
  });
});

describe("BudgetTracker", () => {
  it("tracks cumulative spend, remaining budget, and cost records", () => {
    const tracker = new BudgetTracker({ budgetUsd: 10 });
    const pricing = { inputPerMillionUsd: 2, outputPerMillionUsd: 8 };

    expect(tracker.spentUsd).toBe(0);
    expect(tracker.remainingUsd()).toBe(10);
    expect(() => tracker.assertWithinBudget()).not.toThrow();

    const first = tracker.record(
      "paid-reference:gpt-4.1",
      { inputTokens: 1_000_000, outputTokens: 250_000 },
      pricing,
    );
    expect(first.costUsd).toBeCloseTo(4.0, 10);
    expect(tracker.spentUsd).toBeCloseTo(4.0, 10);
    expect(tracker.remainingUsd()).toBeCloseTo(6.0, 10);
    expect(tracker.records).toHaveLength(1);

    const second = tracker.record(
      "paid-reference:gpt-4.1",
      { inputTokens: 500_000, outputTokens: 500_000 },
      pricing,
    );
    expect(second.costUsd).toBeCloseTo(5.0, 10);
    expect(tracker.spentUsd).toBeCloseTo(9.0, 10);
    expect(tracker.remainingUsd()).toBeCloseTo(1.0, 10);
    expect(tracker.records).toHaveLength(2);
    expect(() => tracker.assertWithinBudget("paid-reference:gpt-4.1")).not.toThrow();
  });

  it("throws BudgetExceededError when a recorded call exceeds budgetUsd", () => {
    const tracker = new BudgetTracker({ budgetUsd: 1.0 });
    const pricing = { inputPerMillionUsd: 5, outputPerMillionUsd: 15 };

    expect(() =>
      tracker.record(
        "paid-reference:custom-model",
        { inputTokens: 100_000, outputTokens: 100_000 },
        pricing,
      ),
    ).toThrow(BudgetExceededError);

    expect(tracker.spentUsd).toBeCloseTo(2.0, 10);
    expect(tracker.remainingUsd()).toBe(0);
    expect(() => tracker.assertWithinBudget("paid-reference:custom-model")).toThrow(
      BudgetExceededError,
    );
  });

  it("blocks further calls via assertWithinBudget once spend reaches exact cap", () => {
    const tracker = new BudgetTracker({ budgetUsd: 2.0 });
    const pricing = { inputPerMillionUsd: 2, outputPerMillionUsd: 0 };

    tracker.record("paid-reference:gpt-4.1", { inputTokens: 1_000_000, outputTokens: 0 }, pricing);
    expect(tracker.spentUsd).toBeCloseTo(2.0, 10);
    expect(tracker.remainingUsd()).toBe(0);
    expect(() => tracker.assertWithinBudget("paid-reference:gpt-4.1")).toThrow(BudgetExceededError);
  });

  it("blocks paid calls immediately when budgetUsd is 0", () => {
    const tracker = new BudgetTracker({ budgetUsd: 0 });
    expect(() => tracker.assertWithinBudget("paid-reference:gpt-4o")).toThrow(BudgetExceededError);
  });

  it("rejects invalid budgetUsd in constructor", () => {
    expect(() => new BudgetTracker({ budgetUsd: -5 })).toThrow(RangeError);
    expect(() => new BudgetTracker({ budgetUsd: Number.POSITIVE_INFINITY })).toThrow(RangeError);
  });
});
