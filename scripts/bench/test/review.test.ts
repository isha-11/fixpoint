import { describe, expect, it } from "vitest";
import { renderReviewHtml, seededShuffle, spearman } from "../src/review.js";

describe("spearman", () => {
  it("is 1 for monotonic agreement and -1 for reversed order", () => {
    expect(spearman([1, 2, 3, 4], [0.1, 0.4, 0.5, 0.9])).toBeCloseTo(1, 10);
    expect(spearman([1, 2, 3, 4], [0.9, 0.5, 0.4, 0.1])).toBeCloseTo(-1, 10);
  });

  it("averages tied ranks", () => {
    expect(spearman([1, 1, 2, 3], [0.2, 0.2, 0.5, 0.9])).toBeCloseTo(1, 10);
  });

  it("returns null when undefined", () => {
    expect(spearman([1, 2], [1, 2])).toBeNull();
    expect(spearman([3, 3, 3], [0.1, 0.2, 0.3])).toBeNull();
  });
});

describe("seededShuffle", () => {
  it("is deterministic per seed and a permutation", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    const a = seededShuffle(items, 7);
    expect(seededShuffle(items, 7)).toEqual(a);
    expect([...a].sort((x, y) => x - y)).toEqual(items);
    expect(seededShuffle(items, 8)).not.toEqual(a);
  });
});

describe("renderReviewHtml", () => {
  it("hides scores by default and escapes descriptions", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    const html = renderReviewHtml(
      [
        {
          key: "syn-0001/2",
          caseId: "syn-0001",
          iteration: 2,
          candidatePng: png,
          referencePng: png,
          description: "<b>Login</b>",
          traceVisual: 0.31,
          traceGraderVersion: "1.1.0",
          composite: 0.74,
        },
      ],
      "test",
    );
    expect(html).toContain('<p class="score" hidden>');
    expect(html).toContain("&lt;b&gt;Login&lt;/b&gt;");
    expect(html).toContain('data-key="syn-0001/2"');
  });
});
