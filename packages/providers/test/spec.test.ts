import { describe, expect, it } from "vitest";
import {
  formatModelSpec,
  InvalidModelSpecError,
  isProviderId,
  parseModelSpec,
} from "../src/index.js";

describe("parseModelSpec", () => {
  it("parses standard provider:modelId specs for all providers", () => {
    expect(parseModelSpec("gemini:gemini-2.5-flash")).toEqual({
      provider: "gemini",
      modelId: "gemini-2.5-flash",
      raw: "gemini:gemini-2.5-flash",
    });

    expect(parseModelSpec("groq:llama-3.3-70b-versatile")).toEqual({
      provider: "groq",
      modelId: "llama-3.3-70b-versatile",
      raw: "groq:llama-3.3-70b-versatile",
    });

    expect(parseModelSpec("openrouter:meta-llama/llama-3.3-70b-instruct")).toEqual({
      provider: "openrouter",
      modelId: "meta-llama/llama-3.3-70b-instruct",
      raw: "openrouter:meta-llama/llama-3.3-70b-instruct",
    });

    expect(parseModelSpec("local:llama3.2")).toEqual({
      provider: "local",
      modelId: "llama3.2",
      raw: "local:llama3.2",
    });

    expect(parseModelSpec("paid-reference:gpt-4o")).toEqual({
      provider: "paid-reference",
      modelId: "gpt-4o",
      raw: "paid-reference:gpt-4o",
    });
  });

  it("preserves colons inside modelId verbatim by splitting on the first colon only", () => {
    const openrouterFree = "openrouter:qwen/qwen2.5-vl-72b-instruct:free";
    expect(parseModelSpec(openrouterFree)).toEqual({
      provider: "openrouter",
      modelId: "qwen/qwen2.5-vl-72b-instruct:free",
      raw: openrouterFree,
    });

    const localTagged = "local:qwen2.5-coder:14b";
    expect(parseModelSpec(localTagged)).toEqual({
      provider: "local",
      modelId: "qwen2.5-coder:14b",
      raw: localTagged,
    });

    const multiColon = "local:registry.local:5000/qwen:14b-q4";
    expect(parseModelSpec(multiColon)).toEqual({
      provider: "local",
      modelId: "registry.local:5000/qwen:14b-q4",
      raw: multiColon,
    });
  });

  it("rejects invalid specs with InvalidModelSpecError", () => {
    const invalidSpecs = [
      "",
      "gemini",
      ":gemini-2.5-flash",
      "gemini:",
      "gemini:   ",
      "openai:gpt-4o",
      "anthropic:claude-3-5-sonnet",
      " gemini:gemini-2.5-flash",
      "gemini:gemini-2.5-flash ",
      "gemini: gemini-2.5-flash",
    ];

    for (const raw of invalidSpecs) {
      expect(() => parseModelSpec(raw)).toThrow(InvalidModelSpecError);
    }
  });
});

describe("formatModelSpec", () => {
  it("formats valid provider and modelId pairs", () => {
    expect(formatModelSpec("openrouter", "qwen/qwen2.5-vl-72b-instruct:free")).toBe(
      "openrouter:qwen/qwen2.5-vl-72b-instruct:free",
    );
    expect(formatModelSpec("local", "qwen2.5-coder:14b")).toBe("local:qwen2.5-coder:14b");
  });

  it("throws InvalidModelSpecError if modelId is empty or has surrounding whitespace", () => {
    expect(() => formatModelSpec("gemini", "")).toThrow(InvalidModelSpecError);
    expect(() => formatModelSpec("gemini", " gemini-2.5-flash")).toThrow(InvalidModelSpecError);
  });
});

describe("isProviderId", () => {
  it("identifies supported provider IDs", () => {
    expect(isProviderId("gemini")).toBe(true);
    expect(isProviderId("groq")).toBe(true);
    expect(isProviderId("openrouter")).toBe(true);
    expect(isProviderId("local")).toBe(true);
    expect(isProviderId("paid-reference")).toBe(true);
    expect(isProviderId("openai")).toBe(false);
    expect(isProviderId("")).toBe(false);
  });
});
