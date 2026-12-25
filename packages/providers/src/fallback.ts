import {
  AllProvidersFailedError,
  BudgetExceededError,
  type ExecutionMode,
  FallbackNotAllowedError,
  PaidReferenceDisabledError,
  type ProviderFailure,
} from "./types.js";

export interface ExecuteWithPolicyOptions<T> {
  mode: ExecutionMode;
  specs: readonly string[];
  run: (spec: string) => Promise<T>;
  onFallback?: ((spec: string, error: unknown) => void) | undefined;
}

export interface ExecuteWithPolicyResult<T> {
  result: T;
  spec: string;
  attempts: number;
  failures: ProviderFailure[];
}

export async function executeWithPolicy<T>(
  options: ExecuteWithPolicyOptions<T>,
): Promise<ExecuteWithPolicyResult<T>> {
  const { mode, specs, run, onFallback } = options;

  if (mode === "benchmark") {
    if (specs.length !== 1) {
      throw new FallbackNotAllowedError(specs);
    }
    const spec = specs[0];
    if (spec === undefined) {
      throw new FallbackNotAllowedError(specs);
    }
    const result = await run(spec);
    return {
      result,
      spec,
      attempts: 1,
      failures: [],
    };
  }

  if (specs.length === 0) {
    throw new AllProvidersFailedError([]);
  }

  const failures: ProviderFailure[] = [];

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i];
    if (spec === undefined) {
      continue;
    }

    try {
      const result = await run(spec);
      return {
        result,
        spec,
        attempts: i + 1,
        failures,
      };
    } catch (error) {
      if (error instanceof BudgetExceededError || error instanceof PaidReferenceDisabledError) {
        throw error;
      }

      failures.push({ spec, error });

      if (i < specs.length - 1) {
        onFallback?.(spec, error);
      }
    }
  }

  throw new AllProvidersFailedError(failures);
}
