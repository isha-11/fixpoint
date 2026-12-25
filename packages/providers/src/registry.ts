import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { BudgetTracker, resolveModelPricing } from "./budget.js";
import { parseModelSpec } from "./spec.js";
import {
  MissingApiKeyError,
  type ModelPricing,
  PaidReferenceDisabledError,
  type ProviderId,
  type ResolvedModel,
} from "./types.js";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
export const DEFAULT_LOCAL_LLM_BASE_URL = "http://localhost:11434/v1";
export const DEFAULT_LOCAL_LLM_API_KEY = "local";
export const DEFAULT_PAID_REFERENCE_BASE_URL = "https://api.openai.com/v1";
export const DEFAULT_PAID_REFERENCE_BUDGET_USD = "10";

export interface ProviderEnv {
  GEMINI_API_KEY?: string | undefined;
  GROQ_API_KEY?: string | undefined;
  OPENROUTER_API_KEY?: string | undefined;
  LOCAL_LLM_BASE_URL?: string | undefined;
  LOCAL_LLM_API_KEY?: string | undefined;
  PAID_REFERENCE?: string | undefined;
  PAID_REFERENCE_API_KEY?: string | undefined;
  PAID_REFERENCE_BASE_URL?: string | undefined;
  PAID_REFERENCE_BUDGET_USD?: string | undefined;
}

export interface ProviderRegistryOptions {
  env?: ProviderEnv | undefined;
  pricing?: Readonly<Record<string, ModelPricing>> | undefined;
  budgetTracker?: BudgetTracker | undefined;
}

export interface ProviderRegistry {
  resolve(spec: string): ResolvedModel;
  readonly budgetTracker: BudgetTracker;
}

function requireEnvKey(env: ProviderEnv, provider: ProviderId, envVar: keyof ProviderEnv): string {
  const value = env[envVar]?.trim();
  if (!value) {
    throw new MissingApiKeyError(provider, envVar);
  }
  return value;
}

function parseBudgetUsd(raw: string | undefined): number {
  const text = raw?.trim() || DEFAULT_PAID_REFERENCE_BUDGET_USD;
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new RangeError(
      `Invalid PAID_REFERENCE_BUDGET_USD "${text}": expected a non-negative finite number`,
    );
  }
  return parsed;
}

export function createProviderRegistry(opts?: ProviderRegistryOptions): ProviderRegistry {
  const env: ProviderEnv = opts?.env ?? process.env;
  const pricingOverrides = opts?.pricing;
  const budgetTracker =
    opts?.budgetTracker ??
    new BudgetTracker({
      budgetUsd: parseBudgetUsd(env.PAID_REFERENCE_BUDGET_USD),
    });

  return {
    budgetTracker,
    resolve(rawSpec: string): ResolvedModel {
      const spec = parseModelSpec(rawSpec);
      const pricing = resolveModelPricing(spec, pricingOverrides);

      switch (spec.provider) {
        case "gemini": {
          const apiKey = requireEnvKey(env, "gemini", "GEMINI_API_KEY");
          const google = createGoogleGenerativeAI({ apiKey });
          return {
            spec,
            model: google(spec.modelId),
            isPaid: false,
            pricing,
          };
        }

        case "groq": {
          const apiKey = requireEnvKey(env, "groq", "GROQ_API_KEY");
          const groq = createOpenAICompatible({
            name: "groq",
            baseURL: GROQ_BASE_URL,
            apiKey,
          });
          return {
            spec,
            model: groq(spec.modelId),
            isPaid: false,
            pricing,
          };
        }

        case "openrouter": {
          const apiKey = requireEnvKey(env, "openrouter", "OPENROUTER_API_KEY");
          const openrouter = createOpenAICompatible({
            name: "openrouter",
            baseURL: OPENROUTER_BASE_URL,
            apiKey,
          });
          return {
            spec,
            model: openrouter(spec.modelId),
            isPaid: false,
            pricing,
          };
        }

        case "local": {
          const baseURL = env.LOCAL_LLM_BASE_URL?.trim() || DEFAULT_LOCAL_LLM_BASE_URL;
          const apiKey = env.LOCAL_LLM_API_KEY?.trim() || DEFAULT_LOCAL_LLM_API_KEY;
          const local = createOpenAICompatible({
            name: "local",
            baseURL,
            apiKey,
          });
          return {
            spec,
            model: local(spec.modelId),
            isPaid: false,
            pricing,
          };
        }

        case "paid-reference": {
          if (env.PAID_REFERENCE !== "1") {
            throw new PaidReferenceDisabledError(spec.raw);
          }
          const apiKey = requireEnvKey(env, "paid-reference", "PAID_REFERENCE_API_KEY");
          budgetTracker.assertWithinBudget(spec.raw);
          const baseURL = env.PAID_REFERENCE_BASE_URL?.trim() || DEFAULT_PAID_REFERENCE_BASE_URL;
          const paid = createOpenAICompatible({
            name: "paid-reference",
            baseURL,
            apiKey,
          });
          return {
            spec,
            model: paid(spec.modelId),
            isPaid: true,
            pricing,
          };
        }
      }
    },
  };
}
