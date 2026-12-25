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
  loadSmokeDevIds,
  MOBILE_VIEWPORT,
  nextId,
  selectSmokeDev,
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
  const realApps: [string, number][] = [
    ["https://github.com/go-gitea/gitea/tree/abc", 4],
    ["https://github.com/louislam/uptime-kuma/tree/def", 3],
    ["https://github.com/actualbudget/actual/tree/ghi", 4],
    ["https://github.com/umami-software/umami/tree/jkl", 5],
    ["https://github.com/Lissy93/dashy/tree/mno", 1],
    ["https://github.com/excalidraw/excalidraw/tree/pqr", 3],
  ];
  let r = 1;
  for (const [sourceUrl, count] of realApps) {
    for (let i = 0; i < count; i++) {
      out.push(
        mk(`real-${String(r).padStart(4, "0")}`, {
          category: CATEGORIES[r % 8] as Category,
          license: { spdx: "MIT", sourceUrl },
        }),
      );
      r++;
    }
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
  it("picks exactly 80 of 120 (67 syn + 13 real), proportionally per synthetic stratum, deterministically", () => {
    const cases = fullDataset();
    expect(cases).toHaveLength(120);
    expect(TARGETS.split).toEqual({ dev: 40, heldout: 80 });

    const a = stratifiedHeldout(cases, TARGETS.split.heldout, 7);
    expect(a).toHaveLength(80);
    expect(new Set(a).size).toBe(80);
    expect(stratifiedHeldout(cases, TARGETS.split.heldout, 7)).toEqual(a);
    expect(stratifiedHeldout(cases, TARGETS.split.heldout, 8)).not.toEqual(a);

    const held = new Set(a);
    const heldSyn = cases.filter((c) => c.source === "synthetic" && held.has(c.id));
    const heldReal = cases.filter((c) => c.source === "real" && held.has(c.id));
    expect(heldSyn).toHaveLength(67);
    expect(heldReal).toHaveLength(13);

    // Each synthetic stratum's heldout share is within one case of 67/100.
    const groups = new Map<string, { n: number; h: number }>();
    for (const c of cases.filter((x) => x.source === "synthetic")) {
      const g = groups.get(stratum(c)) ?? { n: 0, h: 0 };
      g.n++;
      if (held.has(c.id)) g.h++;
      groups.set(stratum(c), g);
    }
    for (const [k, g] of groups) {
      expect(Math.abs(g.h - (g.n * 67) / 100), k).toBeLessThan(1);
    }
  });

  it("keeps real app groups intact with zero sourceUrl overlap and respects pinnedDevIds", () => {
    const cases = fullDataset();
    const pinnedDevIds = new Set(["real-0001", "real-0005"]);
    const heldIds = stratifiedHeldout(cases, TARGETS.split.heldout, 20261207, { pinnedDevIds });
    const held = new Set(heldIds);

    const devReal = cases.filter((c) => c.source === "real" && !held.has(c.id));
    const heldReal = cases.filter((c) => c.source === "real" && held.has(c.id));
    expect(devReal).toHaveLength(7);
    expect(heldReal).toHaveLength(13);

    const devApps = new Set(devReal.map((c) => c.license.sourceUrl));
    const heldApps = new Set(heldReal.map((c) => c.license.sourceUrl));
    for (const app of devApps) {
      expect(heldApps.has(app)).toBe(false);
    }
    expect(devApps).toEqual(
      new Set([
        "https://github.com/go-gitea/gitea/tree/abc",
        "https://github.com/louislam/uptime-kuma/tree/def",
      ]),
    );
  });

  it("refuses more heldout cases than there are cases", () => {
    expect(() => stratifiedHeldout([mk("syn-0001")], 2, 1)).toThrow();
  });
});

describe("selectSmokeDev and loadSmokeDevIds", () => {
  it("picks 8 dev cases covering all 8 categories, preferring real dev cases when available", () => {
    const cases = fullDataset();
    const heldIds = stratifiedHeldout(cases, TARGETS.split.heldout, 20261207, {
      pinnedDevIds: new Set(["real-0001", "real-0005"]),
    });
    const held = new Set(heldIds);
    const smoke = selectSmokeDev(cases, held);

    expect(smoke).toHaveLength(8);
    expect(smoke).toEqual([...smoke].sort());

    const byId = new Map(cases.map((c) => [c.id, c] as const));
    const cats = new Set<Category>();
    for (const id of smoke) {
      expect(held.has(id)).toBe(false);
      const c = byId.get(id);
      expect(c).toBeDefined();
      if (c) cats.add(c.category);
    }
    expect(cats).toEqual(new Set(CATEGORIES));
  });

  it("reads smokeDev from manifest.json and throws clear errors when missing", () => {
    const dir = mkdtempSync(join(tmpdir(), "fixpoint-smoke-"));
    dirs.push(dir);
    expect(() => loadSmokeDevIds(dir)).toThrow(/manifest\.json not found/i);

    writeFileSync(
      join(dir, "manifest.json"),
      JSON.stringify({ version: "v0.1.0", createdAt: "2026-12-25", files: {} }),
    );
    expect(() => loadSmokeDevIds(dir)).toThrow(/no smokeDev/i);

    writeFileSync(
      join(dir, "manifest.json"),
      JSON.stringify({
        version: "v0.1.0",
        createdAt: "2026-12-25",
        smokeDev: ["real-0001", "syn-0001"],
        files: {},
      }),
    );
    expect(loadSmokeDevIds(dir)).toEqual(["real-0001", "syn-0001"]);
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
