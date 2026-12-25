import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { comparePngs } from "../src/png.js";

function png(w: number, h: number, paint?: (data: Buffer) => void): Buffer {
  const p = new PNG({ width: w, height: h });
  p.data.fill(255);
  paint?.(p.data);
  return PNG.sync.write(p);
}

describe("comparePngs", () => {
  it("reports 0 for identical images", () => {
    expect(comparePngs(png(4, 3), png(4, 3))).toEqual({
      sameSize: true,
      width: 4,
      height: 3,
      differentPixels: 0,
    });
  });

  it("counts any channel difference, with no tolerance", () => {
    const b = png(4, 3, (d) => {
      d[0] = 254; // one channel of pixel 0, off by one
      d[4 * 5 + 3] = 0; // alpha of pixel 5
    });
    expect(comparePngs(png(4, 3), b).differentPixels).toBe(2);
  });

  it("treats a size mismatch as fully different", () => {
    const r = comparePngs(png(4, 3), png(3, 4));
    expect(r.sameSize).toBe(false);
    expect(r.differentPixels).toBe(12);
  });
});
