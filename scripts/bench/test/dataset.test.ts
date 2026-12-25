import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { BenchmarkCase } from "@fixpoint/graders";
import { afterEach, describe, expect, it } from "vitest";
import {
  CATEGORIES,
  type Category,
  hashFiles,
  lintDescription,
  loadCases,
  MOBILE_VIEWPORT,
  nextId,
  sha256,
  stratifiedHeldout,
  stratum,
  TARGETS,
} from "../src/dataset.js";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function mk(id: string, over: Partial<BenchmarkCase> = {}): BenchmarkCase {
  return {
    id,
    source: id.startsWith("syn") ? "synthetic" : "real",
    split: "dev",
    category: "form",
    input: { description: "A form.", viewport: { w: 1280, h: 800 } },
    license: { spdx: "CC-BY-4.0" },
    reviewed: false,
    tags: [],
    ...over,
  };
}

/** The v0.1.0 composition: 100 synthetic (20 mobile) + 20 real. */
function fullDataset(): BenchmarkCase[] {
  const out: BenchmarkCase[] = [];
  let n = 1;
  let mobile = 0;
  for (const cat of CATEGORIES) {
    for (let i = 0; i < TARGETS.synthetic[cat]; i++) {
      const isMobile = i < 3 && mobile < TARGETS.mobile;
      if (isMobile) mobile++;
      out.push(
        mk(`syn-${String(n++).padStart(4, "0")}`, {
          category: cat,
          input: {
            description: "x.",
            viewport: isMobile ? { ...MOBILE_VIEWPORT } : { w: 1280, h: 800 },
          },
        }),
      );
    }
  }
  for (let i = 1; i <= TARGETS.real; i++) {
    out.push(mk(`real-${String(i).padStart(4, "0")}`, { category: CATEGORIES[i % 8] as Category }));
  }
  return out;
}

describe("lintDescription", () => {
  it("accepts plain English, including words like export and import", () => {
    expect(
      lintDescription(
        "An orders page with an export button. Users can import a CSV file. Each row has a status badge.",
      ),
    ).toEqual([]);
  });

  it("rejects more than three sentences", () => {
    expect(lintDescription("One. Two. Three. Four.")).toContain("4 sentences (max 3)");
  });

  it("flags code leaks", () => {
    const cases: [string, string][] = [
      ["Uses <Card> with a header.", "JSX/HTML tag"],
      ["A div with className set.", "class attribute"],
      ["Import from @/components/ui/button.", "code keyword"],
      ["A button with bg-primary and p-4.", "utility class"],
      ["Text in #ff0000 red.", "hex colour"],
      ["A 320px wide sidebar.", "CSS length"],
      ["Uses { props } spreading.", "code punctuation"],
    ];
    for (const [text, what] of cases) {
      expect(lintDescription(text).join(";"), text).toContain(what);
    }
  });

  it("requires a description", () => {
    expect(lintDescription(undefined)).toEqual(["missing description"]);
    expect(lintDescription("  ")).toEqual(["missing description"]);
  });
});

describe("nextId", () => {
  it("continues after the highest id of the same source", () => {
    const cases = [mk("syn-0001"), mk("syn-0007"), mk("real-0002")];
    expect(nextId(cases, "synthetic")).toBe("syn-0008");
    expect(nextId(cases, "real")).toBe("real-0003");
    expect(nextId([], "real")).toBe("real-0001");
  });
});

describe("stratifiedHeldout", () => {
  it("picks exactly 40 of 120, proportionally per stratum, deterministically", () => {
    const cases = fullDataset();
    expect(cases).toHaveLength(120);
    const a = stratifiedHeldout(cases, TARGETS.split.heldout, 7);
    expect(a).toHaveLength(40);
    expect(new Set(a).size).toBe(40);
    expect(stratifiedHeldout(cases, TARGETS.split.heldout, 7)).toEqual(a);
    expect(stratifiedHeldout(cases, TARGETS.split.heldout, 8)).not.toEqual(a);

    // Each stratum's heldout share is within one case of a third.
    const held = new Set(a);
    const groups = new Map<string, { n: number; h: number }>();
    for (const c of cases) {
      const g = groups.get(stratum(c)) ?? { n: 0, h: 0 };
      g.n++;
      if (held.has(c.id)) g.h++;
      groups.set(stratum(c), g);
    }
    for (const [k, g] of groups) expect(Math.abs(g.h - g.n / 3), k).toBeLessThan(1);
  });

  it("refuses more heldout cases than there are cases", () => {
    expect(() => stratifiedHeldout([mk("syn-0001")], 2, 1)).toThrow();
  });
});

describe("loadCases and hashFiles", () => {
  it("parses cases, reports schema problems and mismatched ids, and hashes every file", () => {
    const dir = mkdtempSync(join(tmpdir(), "fixpoint-dataset-"));
    dirs.push(dir);
    mkdirSync(join(dir, "cases"));
    mkdirSync(join(dir, "img"));
    writeFileSync(join(dir, "cases", "syn-0001.json"), JSON.stringify(mk("syn-0001")));
    writeFileSync(join(dir, "cases", "syn-0002.json"), JSON.stringify(mk("syn-0003")));
    writeFileSync(join(dir, "cases", "syn-0004.json"), JSON.stringify({ id: "syn-0004" }));
    writeFileSync(join(dir, "img", "syn-0001.png"), "png");
    const { cases, problems } = loadCases(dir);
    expect(cases.map((c) => c.id)).toEqual(["syn-0001", "syn-0003"]);
    expect(problems).toHaveLength(2);
    expect(problems.join("\n")).toContain("cases/syn-0002.json: id is syn-0003");
    const hashes = hashFiles(dir);
    expect(Object.keys(hashes)).toEqual([
      "cases/syn-0001.json",
      "cases/syn-0002.json",
      "cases/syn-0004.json",
      "img/syn-0001.png",
    ]);
    expect(hashes["img/syn-0001.png"]).toBe(sha256("png"));
  });
});
