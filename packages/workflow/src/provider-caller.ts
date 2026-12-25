import {
  createProviderRegistry,
  type ExecutionMode,
  executeWithPolicy,
  type ProviderRegistry,
  type ResolvedModel,
} from "@fixpoint/providers";
import { createAiSdkCaller } from "./loop.js";
import type { GenerateCallInput, GenerateCallOutput, ModelCaller } from "./types.js";

export interface ProviderCallerOptions {
  specs: readonly string[];
  mode?: ExecutionMode;
  registry?: ProviderRegistry;
  temperature?: number;
  maxOutputTokens?: number;
  onFallback?: (spec: string, error: unknown) => void;
  invokeModel?: (resolved: ResolvedModel, input: GenerateCallInput) => Promise<GenerateCallOutput>;
}

/**
 * Create a `ModelCaller` backed by `@fixpoint/providers`, enforcing benchmark/app
 * fallback policy and recording paid-reference token spend against the registry's
 * `BudgetTracker` after every call.
 */
export function createProviderCaller(opts: ProviderCallerOptions): ModelCaller {
  const mode: ExecutionMode = opts.mode ?? "benchmark";
  const registry: ProviderRegistry = opts.registry ?? createProviderRegistry();
  const invokeModel =
    opts.invokeModel ??
    ((resolved: ResolvedModel, input: GenerateCallInput) =>
      createAiSdkCaller(resolved.model, {
        ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
        ...(opts.maxOutputTokens !== undefined ? { maxOutputTokens: opts.maxOutputTokens } : {}),
      })(input));

  return async (input: GenerateCallInput): Promise<GenerateCallOutput> => {
    const { result } = await executeWithPolicy({
      mode,
      specs: opts.specs,
      ...(opts.onFallback !== undefined ? { onFallback: opts.onFallback } : {}),
      run: async (spec) => {
        const resolved = registry.resolve(spec);
        const output = await invokeModel(resolved, input);
        if (resolved.isPaid && output.usage) {
          registry.budgetTracker.record(resolved.spec.raw, output.usage, resolved.pricing);
        }
        return output;
      },
    });
    return result;
  };
}
