import {
  BudgetExceededError,
  type CostRecord,
  type ModelPricing,
  type ParsedModelSpec,
} from "./types.js";

export const ZERO_PRICING: ModelPricing = {
  inputPerMillionUsd: 0,
  outputPerMillionUsd: 0,
};

export const DEFAULT_PAID_FALLBACK_PRICING: ModelPricing = {
  inputPerMillionUsd: 5,
  outputPerMillionUsd: 15,
};

export const DEFAULT_PRICING: Readonly<Record<string, ModelPricing>> = {
  "gpt-4o": { inputPerMillionUsd: 2.5, outputPerMillionUsd: 10 },
  "gpt-4o-mini": { inputPerMillionUsd: 0.15, outputPerMillionUsd: 0.6 },
  "gpt-4.1": { inputPerMillionUsd: 2, outputPerMillionUsd: 8 },
  "gpt-4.1-mini": { inputPerMillionUsd: 0.4, outputPerMillionUsd: 1.6 },
  o3: { inputPerMillionUsd: 2, outputPerMillionUsd: 8 },
  "o4-mini": { inputPerMillionUsd: 1.1, outputPerMillionUsd: 4.4 },
  "claude-sonnet-4-20250514": { inputPerMillionUsd: 3, outputPerMillionUsd: 15 },
  "claude-opus-4-20250514": { inputPerMillionUsd: 15, outputPerMillionUsd: 75 },
  "claude-3-5-sonnet-20241022": { inputPerMillionUsd: 3, outputPerMillionUsd: 15 },
};

export function resolveModelPricing(
  spec: ParsedModelSpec,
  overrides?: Readonly<Record<string, ModelPricing>>,
): ModelPricing {
  const override = overrides?.[spec.raw] ?? overrides?.[spec.modelId];
  if (override) {
    return override;
  }

  if (spec.provider !== "paid-reference") {
    return ZERO_PRICING;
  }

  return (
    DEFAULT_PRICING[spec.raw] ?? DEFAULT_PRICING[spec.modelId] ?? DEFAULT_PAID_FALLBACK_PRICING
  );
}

export function estimateCostUsd(
  usage: { inputTokens: number; outputTokens: number },
  pricing: ModelPricing,
): number {
  if (!Number.isFinite(usage.inputTokens) || usage.inputTokens < 0) {
    throw new RangeError(
      `inputTokens must be a non-negative finite number, got ${usage.inputTokens}`,
    );
  }
  if (!Number.isFinite(usage.outputTokens) || usage.outputTokens < 0) {
    throw new RangeError(
      `outputTokens must be a non-negative finite number, got ${usage.outputTokens}`,
    );
  }
  if (!Number.isFinite(pricing.inputPerMillionUsd) || pricing.inputPerMillionUsd < 0) {
    throw new RangeError(
      `inputPerMillionUsd must be a non-negative finite number, got ${pricing.inputPerMillionUsd}`,
    );
  }
  if (!Number.isFinite(pricing.outputPerMillionUsd) || pricing.outputPerMillionUsd < 0) {
    throw new RangeError(
      `outputPerMillionUsd must be a non-negative finite number, got ${pricing.outputPerMillionUsd}`,
    );
  }

  return (
    (usage.inputTokens / 1_000_000) * pricing.inputPerMillionUsd +
    (usage.outputTokens / 1_000_000) * pricing.outputPerMillionUsd
  );
}

export class BudgetTracker {
  readonly budgetUsd: number;
  private _spentUsd = 0;
  private readonly _records: CostRecord[] = [];

  constructor(options: { budgetUsd: number }) {
    if (!Number.isFinite(options.budgetUsd) || options.budgetUsd < 0) {
      throw new RangeError(
        `budgetUsd must be a non-negative finite number, got ${options.budgetUsd}`,
      );
    }
    this.budgetUsd = options.budgetUsd;
  }

  get spentUsd(): number {
    return this._spentUsd;
  }

  get records(): readonly CostRecord[] {
    return this._records;
  }

  remainingUsd(): number {
    return Math.max(0, this.budgetUsd - this._spentUsd);
  }

  assertWithinBudget(spec?: string): void {
    if (this._spentUsd >= this.budgetUsd) {
      throw new BudgetExceededError(this._spentUsd, this.budgetUsd, spec);
    }
  }

  record(
    spec: string,
    usage: { inputTokens: number; outputTokens: number },
    pricing: ModelPricing,
  ): CostRecord {
    const costUsd = estimateCostUsd(usage, pricing);
    const entry: CostRecord = {
      spec,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costUsd,
    };

    this._spentUsd += costUsd;
    this._records.push(entry);

    if (this._spentUsd > this.budgetUsd) {
      throw new BudgetExceededError(this._spentUsd, this.budgetUsd, spec);
    }

    return entry;
  }
}
