import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BenchmarkCase } from "@fixpoint/graders";
import { afterEach, describe, expect, it } from "vitest";
import { loadCase } from "../src/paths.js";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function dataset(cases: Record<string, Partial<BenchmarkCase>>): string {
  const dir = mkdtempSync(join(tmpdir(), "fixpoint-paths-"));
  dirs.push(dir);
  mkdirSync(join(dir, "cases"));
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ version: "test-0" }));
  for (const [id, over] of Object.entries(cases)) {
    const c = {
      id,
      source: "synthetic",
      split: "dev",
      category: "form",
      input: { description: "A form.", viewport: { w: 1280, h: 800 } },
      license: { spdx: "CC-BY-4.0" },
      reviewed: true,
      tags: [],
      ...over,
    };
    writeFileSync(join(dir, "cases", `${id}.json`), JSON.stringify(c));
  }
  return dir;
}

const input = (colorScheme?: "light" | "dark") => ({
  description: "A form.",
  viewport: { w: 1280, h: 800 },
  ...(colorScheme ? { colorScheme } : {}),
});

describe("loadCase colorScheme (D13)", () => {
  it("defaults to light when input.colorScheme is absent, whatever the category", () => {
    const dir = dataset({ "syn-0001": {}, "syn-0002": { category: "dark" } });
    expect(loadCase(dir, "syn-0001").colorScheme).toBe("light");
    expect(loadCase(dir, "syn-0002").colorScheme).toBe("light");
  });

  it("reads input.colorScheme, independent of the category", () => {
    const dir = dataset({
      "syn-0003": { category: "dashboard", input: input("dark") },
      "syn-0004": { category: "dark", input: input("light") },
    });
    expect(loadCase(dir, "syn-0003").colorScheme).toBe("dark");
    expect(loadCase(dir, "syn-0004").colorScheme).toBe("light");
    expect(loadCase(dir, "syn-0003").datasetVersion).toBe("test-0");
  });

  it("rejects an unknown colorScheme", () => {
    const dir = dataset({ "syn-0005": { input: { ...input(), colorScheme: "sepia" } as never } });
    expect(() => loadCase(dir, "syn-0005")).toThrow();
  });
});
