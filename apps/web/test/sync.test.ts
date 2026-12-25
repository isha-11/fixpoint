import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type SyncManifest, syncResultsData } from "../scripts/sync-data.js";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "fixpoint-web-sync-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("syncResultsData", () => {
  it("bundles runs, case artifacts, reference screenshots, and sorts newest first", () => {
    const root = createTempDir();
    const resultsDir = join(root, "results");
    const datasetsDir = join(root, "datasets");
    const outDir = join(root, "out");

    // Older run
    const olderRunDir = join(resultsDir, "20260101-100000-model-a");
    const olderCaseDir = join(olderRunDir, "cases", "syn-0001");
    mkdirSync(olderCaseDir, { recursive: true });
    writeFileSync(
      join(olderRunDir, "summary.json"),
      JSON.stringify({
        meta: {
          model: "gemini:model-a",
          datasetVersion: "v0.1.0",
          split: "dev",
          maxIterations: 3,
          renderMode: "local",
          startedAt: "2026-01-01T10:00:00.000Z",
        },
        casesTotal: 1,
        casesSucceeded: 1,
        meanInitialComposite: 0.6,
        meanBestComposite: 0.85,
        meanDelta: 0.25,
        improvedCount: 1,
      }),
      "utf8",
    );
    writeFileSync(join(olderCaseDir, "trace.json"), JSON.stringify({ caseId: "syn-0001" }), "utf8");
    writeFileSync(
      join(olderCaseDir, "best.tsx"),
      "export default function App() { return null; }",
      "utf8",
    );
    writeFileSync(join(olderCaseDir, "iter-1.png"), Buffer.from("iter1-png"));
    writeFileSync(join(olderCaseDir, "iter-2.png"), Buffer.from("iter2-png"));
    writeFileSync(join(olderCaseDir, "best.png"), Buffer.from("best-png"));
    writeFileSync(join(olderCaseDir, "ignore.txt"), "should not be copied", "utf8");

    // Newer run
    const newerRunDir = join(resultsDir, "20260201-120000-model-b");
    mkdirSync(newerRunDir, { recursive: true });
    writeFileSync(
      join(newerRunDir, "summary.json"),
      JSON.stringify({
        meta: {
          model: "gemini:model-b",
          datasetVersion: "v0.1.0",
          split: "dev",
          maxIterations: 2,
          renderMode: "docker",
          startedAt: "2026-02-01T12:00:00.000Z",
        },
        casesTotal: 2,
        casesSucceeded: 2,
        meanInitialComposite: 0.7,
        meanBestComposite: 0.9,
        meanDelta: 0.2,
        improvedCount: 2,
      }),
      "utf8",
    );

    // Dataset reference screenshot
    const imgDir = join(datasetsDir, "v0.1.0", "img");
    mkdirSync(imgDir, { recursive: true });
    writeFileSync(join(imgDir, "syn-0001.png"), Buffer.from("ref-png-bytes"));

    const manifest = syncResultsData({ resultsDir, datasetsDir, outDir });

    expect(manifest.runs).toHaveLength(2);
    expect(manifest.runs[0]?.id).toBe("20260201-120000-model-b");
    expect(manifest.runs[1]?.id).toBe("20260101-100000-model-a");
    expect(manifest.runs[1]?.meanDelta).toBeCloseTo(0.25);

    // index.json written and matches returned manifest
    const writtenIndex = JSON.parse(
      readFileSync(join(outDir, "index.json"), "utf8"),
    ) as SyncManifest;
    expect(writtenIndex.runs.map((r) => r.id)).toEqual([
      "20260201-120000-model-b",
      "20260101-100000-model-a",
    ]);

    // Case files and ref.png copied
    const syncedCaseDir = join(outDir, "runs", "20260101-100000-model-a", "cases", "syn-0001");
    expect(existsSync(join(outDir, "runs", "20260101-100000-model-a", "summary.json"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "trace.json"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "best.tsx"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "best.png"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "iter-1.png"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "iter-2.png"))).toBe(true);
    expect(existsSync(join(syncedCaseDir, "ignore.txt"))).toBe(false);
    expect(readFileSync(join(syncedCaseDir, "ref.png"))).toEqual(Buffer.from("ref-png-bytes"));
  });

  it("handles missing or empty resultsDir gracefully", () => {
    const root = createTempDir();
    const missingResultsDir = join(root, "does-not-exist");
    const datasetsDir = join(root, "datasets");
    const outDir = join(root, "out");

    const missingManifest = syncResultsData({
      resultsDir: missingResultsDir,
      datasetsDir,
      outDir,
    });
    expect(missingManifest.runs).toEqual([]);
    const writtenMissing = JSON.parse(
      readFileSync(join(outDir, "index.json"), "utf8"),
    ) as SyncManifest;
    expect(writtenMissing.runs).toEqual([]);

    const emptyResultsDir = join(root, "empty-results");
    mkdirSync(emptyResultsDir, { recursive: true });
    const emptyManifest = syncResultsData({
      resultsDir: emptyResultsDir,
      datasetsDir,
      outDir,
    });
    expect(emptyManifest.runs).toEqual([]);
    const writtenEmpty = JSON.parse(
      readFileSync(join(outDir, "index.json"), "utf8"),
    ) as SyncManifest;
    expect(writtenEmpty.runs).toEqual([]);
  });
});
