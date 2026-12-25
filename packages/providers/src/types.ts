import type { LanguageModel } from "ai";

export const PROVIDER_IDS = ["gemini", "groq", "openrouter", "local", "paid-reference"] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export type ExecutionMode = "benchmark" | "app";

export type ModelSpec = `${ProviderId}:${string}`;

export interface ParsedModelSpec {
  provider: ProviderId;
  modelId: string;
  raw: string;
}

export interface ModelPricing {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface CostRecord {
  spec: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface ResolvedModel {
  spec: ParsedModelSpec;
  model: LanguageModel;
  isPaid: boolean;
  pricing: ModelPricing;
}

export interface ProviderFailure {
  spec: string;
  error: unknown;
}

export class InvalidModelSpecError extends Error {
  readonly raw: string;
  readonly reason: string;

  constructor(raw: string, reason: string) {
    super(`Invalid model spec "${raw}": ${reason}`);
    this.name = "InvalidModelSpecError";
    this.raw = raw;
    this.reason = reason;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class MissingApiKeyError extends Error {
  readonly provider: ProviderId;
  readonly envVar: string;

  constructor(provider: ProviderId, envVar: string) {
    super(`Missing API key for provider "${provider}": set ${envVar}`);
    this.name = "MissingApiKeyError";
    this.provider = provider;
    this.envVar = envVar;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class PaidReferenceDisabledError extends Error {
  readonly spec: string;

  constructor(spec: string) {
    super(`Paid reference model "${spec}" is disabled. Set PAID_REFERENCE=1 to opt in explicitly.`);
    this.name = "PaidReferenceDisabledError";
    this.spec = spec;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BudgetExceededError extends Error {
  readonly spentUsd: number;
  readonly budgetUsd: number;
  readonly spec?: string | undefined;

  constructor(spentUsd: number, budgetUsd: number, spec?: string) {
    const suffix = spec ? ` while running "${spec}"` : "";
    super(
      `Paid reference budget exceeded${suffix}: spent $${spentUsd.toFixed(6)} against cap $${budgetUsd.toFixed(6)}`,
    );
    this.name = "BudgetExceededError";
    this.spentUsd = spentUsd;
    this.budgetUsd = budgetUsd;
    this.spec = spec;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class FallbackNotAllowedError extends Error {
  readonly specs: readonly string[];

  constructor(specs: readonly string[]) {
    super(
      `Benchmark mode requires exactly 1 pinned model spec; received ${specs.length} (${specs.join(", ") || "none"})`,
    );
    this.name = "FallbackNotAllowedError";
    this.specs = [...specs];
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class AllProvidersFailedError extends Error {
  readonly failures: readonly ProviderFailure[];

  constructor(failures: readonly ProviderFailure[]) {
    const summary =
      failures.length === 0
        ? "no model specs provided"
        : failures
            .map(({ spec, error }) => {
              const detail = error instanceof Error ? error.message : String(error);
              return `${spec}: ${detail}`;
            })
            .join("; ");
    super(`All providers failed: ${summary}`);
    this.name = "AllProvidersFailedError";
    this.failures = [...failures];
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
