import {
  InvalidModelSpecError,
  type ModelSpec,
  type ParsedModelSpec,
  PROVIDER_IDS,
  type ProviderId,
} from "./types.js";

const PROVIDER_ID_SET: ReadonlySet<string> = new Set(PROVIDER_IDS);

export function isProviderId(value: string): value is ProviderId {
  return PROVIDER_ID_SET.has(value);
}

/**
 * Strictly parses a `<provider>:<modelId>` spec.
 * Splits on the FIRST colon only so model IDs containing colons
 * (e.g. `openrouter:qwen/qwen2.5-vl-72b-instruct:free`, `local:qwen2.5-coder:14b`)
 * are preserved verbatim with no silent remapping.
 */
export function parseModelSpec(raw: string): ParsedModelSpec {
  if (raw.length === 0) {
    throw new InvalidModelSpecError(raw, 'expected "<provider>:<modelId>" format');
  }

  if (raw !== raw.trim()) {
    throw new InvalidModelSpecError(raw, "spec must not have leading or trailing whitespace");
  }

  const colonIndex = raw.indexOf(":");
  if (colonIndex === -1) {
    throw new InvalidModelSpecError(raw, 'expected "<provider>:<modelId>" format');
  }

  const providerPart = raw.slice(0, colonIndex);
  const modelId = raw.slice(colonIndex + 1);

  if (!isProviderId(providerPart)) {
    throw new InvalidModelSpecError(
      raw,
      `unknown provider "${providerPart}" (expected one of: ${PROVIDER_IDS.join(", ")})`,
    );
  }

  if (modelId.length === 0 || modelId.trim().length === 0) {
    throw new InvalidModelSpecError(raw, "modelId must not be empty");
  }

  if (modelId !== modelId.trim()) {
    throw new InvalidModelSpecError(raw, "modelId must not have leading or trailing whitespace");
  }

  return {
    provider: providerPart,
    modelId,
    raw,
  };
}

export function formatModelSpec(provider: ProviderId, modelId: string): ModelSpec {
  const formatted = `${provider}:${modelId}`;
  parseModelSpec(formatted);
  return formatted as ModelSpec;
}
