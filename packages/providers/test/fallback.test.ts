import { describe, expect, it, vi } from "vitest";
import {
  AllProvidersFailedError,
  BudgetExceededError,
  executeWithPolicy,
  FallbackNotAllowedError,
  PaidReferenceDisabledError,
} from "../src/index.js";

describe("executeWithPolicy", () => {
  describe("benchmark mode", () => {
    it("succeeds when exactly 1 spec is provided", async () => {
      const run = vi.fn(async (spec: string) => `ok:${spec}`);
      const outcome = await executeWithPolicy({
        mode: "benchmark",
        specs: ["gemini:gemini-2.5-flash"],
        run,
      });

      expect(outcome).toEqual({
        result: "ok:gemini:gemini-2.5-flash",
        spec: "gemini:gemini-2.5-flash",
        attempts: 1,
        failures: [],
      });
      expect(run).toHaveBeenCalledTimes(1);
    });

    it("rejects more than 1 spec immediately with FallbackNotAllowedError", async () => {
      const run = vi.fn(async (spec: string) => spec);

      await expect(
        executeWithPolicy({
          mode: "benchmark",
          specs: ["gemini:gemini-2.5-flash", "groq:llama-3.3-70b-versatile"],
          run,
        }),
      ).rejects.toThrow(FallbackNotAllowedError);

      expect(run).not.toHaveBeenCalled();
    });

    it("rejects 0 specs immediately with FallbackNotAllowedError", async () => {
      const run = vi.fn(async (spec: string) => spec);

      await expect(
        executeWithPolicy({
          mode: "benchmark",
          specs: [],
          run,
        }),
      ).rejects.toThrow(FallbackNotAllowedError);

      expect(run).not.toHaveBeenCalled();
    });

    it("propagates errors directly without retrying in benchmark mode", async () => {
      const boom = new Error("rate limited");
      const run = vi.fn(async () => {
        throw boom;
      });

      await expect(
        executeWithPolicy({
          mode: "benchmark",
          specs: ["gemini:gemini-2.5-flash"],
          run,
        }),
      ).rejects.toBe(boom);

      expect(run).toHaveBeenCalledTimes(1);
    });
  });

  describe("app mode", () => {
    it("falls back in order on failure and invokes onFallback", async () => {
      const firstError = new Error("gemini 429");
      const onFallback = vi.fn();
      const run = vi.fn(async (spec: string) => {
        if (spec === "gemini:gemini-2.5-flash") {
          throw firstError;
        }
        return `generated-by:${spec}`;
      });

      const outcome = await executeWithPolicy({
        mode: "app",
        specs: [
          "gemini:gemini-2.5-flash",
          "groq:llama-3.3-70b-versatile",
          "local:qwen2.5-coder:14b",
        ],
        run,
        onFallback,
      });

      expect(outcome).toEqual({
        result: "generated-by:groq:llama-3.3-70b-versatile",
        spec: "groq:llama-3.3-70b-versatile",
        attempts: 2,
        failures: [{ spec: "gemini:gemini-2.5-flash", error: firstError }],
      });
      expect(onFallback).toHaveBeenCalledTimes(1);
      expect(onFallback).toHaveBeenCalledWith("gemini:gemini-2.5-flash", firstError);
      expect(run).toHaveBeenCalledTimes(2);
    });

    it("throws AllProvidersFailedError containing all per-spec errors when every spec fails", async () => {
      const err1 = new Error("gemini failed");
      const err2 = new Error("groq failed");
      const onFallback = vi.fn();

      const run = vi.fn(async (spec: string) => {
        if (spec.startsWith("gemini:")) {
          throw err1;
        }
        throw err2;
      });

      let caught: unknown;
      try {
        await executeWithPolicy({
          mode: "app",
          specs: ["gemini:gemini-2.5-flash", "groq:llama-3.3-70b-versatile"],
          run,
          onFallback,
        });
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(AllProvidersFailedError);
      const allFailed = caught as AllProvidersFailedError;
      expect(allFailed.failures).toEqual([
        { spec: "gemini:gemini-2.5-flash", error: err1 },
        { spec: "groq:llama-3.3-70b-versatile", error: err2 },
      ]);
      // onFallback is called only when falling back to a next spec
      expect(onFallback).toHaveBeenCalledTimes(1);
      expect(onFallback).toHaveBeenCalledWith("gemini:gemini-2.5-flash", err1);
    });

    it("throws AllProvidersFailedError when specs list is empty", async () => {
      await expect(
        executeWithPolicy({
          mode: "app",
          specs: [],
          run: async (spec) => spec,
        }),
      ).rejects.toThrow(AllProvidersFailedError);
    });

    it("aborts immediately on BudgetExceededError without falling back", async () => {
      const budgetErr = new BudgetExceededError(10.5, 10, "paid-reference:gpt-4o");
      const onFallback = vi.fn();
      const run = vi.fn(async () => {
        throw budgetErr;
      });

      await expect(
        executeWithPolicy({
          mode: "app",
          specs: ["paid-reference:gpt-4o", "local:qwen2.5-coder:14b"],
          run,
          onFallback,
        }),
      ).rejects.toBe(budgetErr);

      expect(run).toHaveBeenCalledTimes(1);
      expect(onFallback).not.toHaveBeenCalled();
    });

    it("aborts immediately on PaidReferenceDisabledError without falling back", async () => {
      const disabledErr = new PaidReferenceDisabledError("paid-reference:gpt-4o");
      const onFallback = vi.fn();
      const run = vi.fn(async () => {
        throw disabledErr;
      });

      await expect(
        executeWithPolicy({
          mode: "app",
          specs: ["paid-reference:gpt-4o", "local:qwen2.5-coder:14b"],
          run,
          onFallback,
        }),
      ).rejects.toBe(disabledErr);

      expect(run).toHaveBeenCalledTimes(1);
      expect(onFallback).not.toHaveBeenCalled();
    });
  });
});
