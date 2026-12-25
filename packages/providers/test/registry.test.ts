import { describe, expect, it } from "vitest";
import {
  BudgetExceededError,
  BudgetTracker,
  createProviderRegistry,
  DEFAULT_PRICING,
  InvalidModelSpecError,
  MissingApiKeyError,
  PaidReferenceDisabledError,
  ZERO_PRICING,
} from "../src/index.js";

function getModelId(model: unknown): string {
  if (typeof model === "string") {
    return model;
  }
  if (model && typeof model === "object" && "modelId" in model) {
    return String((model as { modelId: unknown }).modelId);
  }
  throw new Error("Expected LanguageModel with modelId");
}

function getProviderName(model: unknown): string {
  if (model && typeof model === "object" && "provider" in model) {
    return String((model as { provider: unknown }).provider);
  }
  throw new Error("Expected LanguageModel with provider");
}

describe("createProviderRegistry", () => {
  it("resolves all 5 providers with mock env and preserves exact model IDs", () => {
    const registry = createProviderRegistry({
      env: {
        GEMINI_API_KEY: "test-gemini-key",
        GROQ_API_KEY: "test-groq-key",
        OPENROUTER_API_KEY: "test-openrouter-key",
        PAID_REFERENCE: "1",
        PAID_REFERENCE_API_KEY: "test-paid-key",
        PAID_REFERENCE_BUDGET_USD: "25",
      },
    });

    expect(registry.budgetTracker.budgetUsd).toBe(25);

    const gemini = registry.resolve("gemini:gemini-2.5-flash");
    expect(gemini.spec.provider).toBe("gemini");
    expect(gemini.spec.modelId).toBe("gemini-2.5-flash");
    expect(gemini.isPaid).toBe(false);
    expect(gemini.pricing).toEqual(ZERO_PRICING);
    expect(getModelId(gemini.model)).toBe("gemini-2.5-flash");

    const groq = registry.resolve("groq:llama-3.3-70b-versatile");
    expect(groq.spec.provider).toBe("groq");
    expect(groq.isPaid).toBe(false);
    expect(groq.pricing).toEqual(ZERO_PRICING);
    expect(getModelId(groq.model)).toBe("llama-3.3-70b-versatile");
    expect(getProviderName(groq.model)).toContain("groq");

    const openrouter = registry.resolve("openrouter:qwen/qwen2.5-vl-72b-instruct:free");
    expect(openrouter.spec.provider).toBe("openrouter");
    expect(openrouter.spec.modelId).toBe("qwen/qwen2.5-vl-72b-instruct:free");
    expect(openrouter.isPaid).toBe(false);
    expect(openrouter.pricing).toEqual(ZERO_PRICING);
    expect(getModelId(openrouter.model)).toBe("qwen/qwen2.5-vl-72b-instruct:free");
    expect(getProviderName(openrouter.model)).toContain("openrouter");

    const local = registry.resolve("local:qwen2.5-coder:14b");
    expect(local.spec.provider).toBe("local");
    expect(local.spec.modelId).toBe("qwen2.5-coder:14b");
    expect(local.isPaid).toBe(false);
    expect(local.pricing).toEqual(ZERO_PRICING);
    expect(getModelId(local.model)).toBe("qwen2.5-coder:14b");
    expect(getProviderName(local.model)).toContain("local");

    const paid = registry.resolve("paid-reference:gpt-4o");
    expect(paid.spec.provider).toBe("paid-reference");
    expect(paid.spec.modelId).toBe("gpt-4o");
    expect(paid.isPaid).toBe(true);
    expect(paid.pricing).toEqual(DEFAULT_PRICING["gpt-4o"]);
    expect(getModelId(paid.model)).toBe("gpt-4o");
    expect(getProviderName(paid.model)).toContain("paid-reference");
  });

  it("does not require an API key for local models and supports custom base URL", () => {
    const registry = createProviderRegistry({
      env: {
        LOCAL_LLM_BASE_URL: "http://127.0.0.1:8080/v1",
      },
    });

    const local = registry.resolve("local:qwen2.5-coder:7b");
    expect(local.isPaid).toBe(false);
    expect(getModelId(local.model)).toBe("qwen2.5-coder:7b");
  });

  it("throws MissingApiKeyError when required API keys are missing", () => {
    const registry = createProviderRegistry({
      env: {
        PAID_REFERENCE: "1",
      },
    });

    expect(() => registry.resolve("gemini:gemini-2.5-flash")).toThrow(MissingApiKeyError);
    expect(() => registry.resolve("groq:llama-3.3-70b-versatile")).toThrow(MissingApiKeyError);
    expect(() => registry.resolve("openrouter:qwen/qwen2.5-vl-72b-instruct:free")).toThrow(
      MissingApiKeyError,
    );
    expect(() => registry.resolve("paid-reference:gpt-4o")).toThrow(MissingApiKeyError);
  });

  it("gates paid-reference strictly behind PAID_REFERENCE === '1'", () => {
    for (const paidFlag of [undefined, "", "0", "true", "yes"]) {
      const registry = createProviderRegistry({
        env: {
          PAID_REFERENCE: paidFlag,
          PAID_REFERENCE_API_KEY: "test-paid-key",
        },
      });

      expect(() => registry.resolve("paid-reference:gpt-4o")).toThrow(PaidReferenceDisabledError);
    }
  });

  it("enforces budget cap when resolving paid-reference models", () => {
    const budgetTracker = new BudgetTracker({ budgetUsd: 1.0 });
    const registry = createProviderRegistry({
      env: {
        PAID_REFERENCE: "1",
        PAID_REFERENCE_API_KEY: "test-paid-key",
        PAID_REFERENCE_BASE_URL: "https://api.example.com/v1",
      },
      budgetTracker,
    });

    const resolved = registry.resolve("paid-reference:gpt-4o");
    expect(resolved.isPaid).toBe(true);

    // Exhaust the budget cap exactly
    budgetTracker.record(
      resolved.spec.raw,
      { inputTokens: 400_000, outputTokens: 0 },
      resolved.pricing,
    );

    expect(() => registry.resolve("paid-reference:gpt-4o")).toThrow(BudgetExceededError);
  });

  it("defaults PAID_REFERENCE_BUDGET_USD to 10 and rejects invalid values", () => {
    const defaultRegistry = createProviderRegistry({ env: {} });
    expect(defaultRegistry.budgetTracker.budgetUsd).toBe(10);

    expect(() =>
      createProviderRegistry({
        env: { PAID_REFERENCE_BUDGET_USD: "not-a-number" },
      }),
    ).toThrow(RangeError);
  });

  it("throws InvalidModelSpecError on malformed specs", () => {
    const registry = createProviderRegistry({ env: {} });
    expect(() => registry.resolve("bad-spec")).toThrow(InvalidModelSpecError);
  });
});
