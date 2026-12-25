import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { GRADERS_VERSION, gradeVisual, VISUAL_METRIC } from "../src/index.js";

type Rgb = readonly [number, number, number];

function createCanvas(w: number, h: number, bg: Rgb): PNG {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h * 4; i += 4) {
    png.data[i] = bg[0];
    png.data[i + 1] = bg[1];
    png.data[i + 2] = bg[2];
    png.data[i + 3] = 255;
  }
  return png;
}

function fillRect(png: PNG, x: number, y: number, w: number, h: number, color: Rgb): void {
  const xEnd = Math.min(png.width, x + w);
  const yEnd = Math.min(png.height, y + h);
  for (let py = Math.max(0, y); py < yEnd; py++) {
    for (let px = Math.max(0, x); px < xEnd; px++) {
      const i = (py * png.width + px) * 4;
      png.data[i] = color[0];
      png.data[i + 1] = color[1];
      png.data[i + 2] = color[2];
      png.data[i + 3] = 255;
    }
  }
}

function strokeRect(png: PNG, x: number, y: number, w: number, h: number, color: Rgb): void {
  fillRect(png, x, y, w, 1, color);
  fillRect(png, x, y + h - 1, w, 1, color);
  fillRect(png, x, y, 1, h, color);
  fillRect(png, x + w - 1, y, 1, h, color);
}

const WHITE: Rgb = [255, 255, 255];
const CARD_BG: Rgb = [244, 244, 245]; // #f4f4f5
const CARD_BORDER: Rgb = [212, 212, 216]; // #d4d4d8
const TEXT_DARK: Rgb = [24, 24, 27]; // #18181b
const TEXT_MUTED: Rgb = [113, 113, 122]; // #71717a

/** Draw a 360x260 login-style card on a 1280x800 white page at (cardX, cardY). */
function sparseCardPage(cardX = 460, cardY = 270, copyEdit = false): Buffer {
  const png = createCanvas(1280, 800, WHITE);
  fillRect(png, cardX, cardY, 360, 260, CARD_BG);
  strokeRect(png, cardX, cardY, 360, 260, CARD_BORDER);
  // Title and subtitle bars
  fillRect(png, cardX + 24, cardY + 24, 180, 20, TEXT_DARK);
  fillRect(png, cardX + 24, cardY + 54, copyEdit ? 220 : 240, 12, TEXT_MUTED);
  // Two input fields
  fillRect(png, cardX + 24, cardY + 86, 312, 34, WHITE);
  strokeRect(png, cardX + 24, cardY + 86, 312, 34, CARD_BORDER);
  fillRect(png, cardX + 24, cardY + 132, 312, 34, WHITE);
  strokeRect(png, cardX + 24, cardY + 132, 312, 34, CARD_BORDER);
  // Primary CTA button
  fillRect(png, cardX + 24, cardY + 190, 312, 38, TEXT_DARK);
  return PNG.sync.write(png);
}

/**
 * A text-heavy page: lines of glyph-like blocks. `glyphW`/`gap` vary the "font" while keeping the
 * same lines, line lengths and positions.
 */
function textPage(offsetX = 0, offsetY = 0, glyphW = 7, gap = 2): Buffer {
  const png = createCanvas(1280, 800, WHITE);
  const lines = [
    { x: 240, y: 120, len: 620, h: 28 },
    { x: 240, y: 170, len: 520, h: 28 },
    { x: 240, y: 240, len: 700, h: 12 },
    { x: 240, y: 262, len: 660, h: 12 },
    { x: 240, y: 320, len: 120, h: 36 },
  ];
  for (const line of lines) {
    if (line.h === 36) {
      fillRect(png, line.x + offsetX, line.y + offsetY, line.len, line.h, TEXT_DARK);
      continue;
    }
    for (let x = 0; x + glyphW <= line.len; x += glyphW + gap) {
      fillRect(png, line.x + offsetX + x, line.y + offsetY, glyphW, line.h, TEXT_DARK);
    }
  }
  return PNG.sync.write(png);
}

describe("visual grader (ssim-fg-v2)", () => {
  const refCard = sparseCardPage();

  it("exports bumped version and ssim-fg-v2 metric", () => {
    expect(GRADERS_VERSION).toBe("1.2.0");
    expect(VISUAL_METRIC).toBe("ssim-fg-v2");
  });

  it("scores 1.0 for identical images and exposes foreground details", () => {
    const res = gradeVisual(refCard, refCard);
    expect(res.score).toBe(1);
    expect(res.pass).toBe(true);
    expect(res.details).toMatchObject({
      metric: "ssim-fg-v2",
      ssim: 1,
      foregroundSsim: 1,
      layoutOverlap: 1,
      size: { w: 1280, h: 800 },
    });
    expect(res.details.activeTileRatio).toBeGreaterThan(0.05);
    expect(res.details.activeTileRatio).toBeLessThan(0.2);
  });

  it("closes the sparse light page loophole against blank and plain-filler outputs", () => {
    const blank = PNG.sync.write(createCanvas(1280, 800, WHITE));
    const blankRes = gradeVisual(blank, refCard);
    // Raw global SSIM is deceptively high on sparse light pages (>0.88)
    expect(blankRes.details.ssim).toBeGreaterThan(0.88);
    // the foreground terms still firmly fail blank output
    expect(blankRes.score).toBeLessThan(0.55);
    expect(blankRes.pass).toBe(false);
    expect(blankRes.details.layoutOverlap).toBe(0);
    expect(blankRes.details.foregroundSsim).toBe(0);

    // 1-line plain filler at top-left
    const fillerCanvas = createCanvas(1280, 800, WHITE);
    fillRect(fillerCanvas, 32, 32, 160, 14, TEXT_DARK);
    const filler = PNG.sync.write(fillerCanvas);
    const fillerRes = gradeVisual(filler, refCard);
    expect(fillerRes.details.ssim).toBeGreaterThan(0.88);
    expect(fillerRes.score).toBeLessThan(0.55);
    expect(fillerRes.pass).toBe(false);
  });

  it("keeps small copy-edits on a sparse light card passing (>= 0.95)", () => {
    const edited = sparseCardPage(460, 270, true);
    const res = gradeVisual(edited, refCard);
    expect(res.score).toBeGreaterThanOrEqual(0.95);
    expect(res.pass).toBe(true);
  });

  it("penalizes shifted/reordered cards on a sparse light page", () => {
    const shiftedFar = sparseCardPage(64, 64);
    const farRes = gradeVisual(shiftedFar, refCard);
    expect(farRes.score).toBeLessThan(0.55);
    expect(farRes.pass).toBe(false);

    // 160px is 5x the shift tolerance: intact content in the wrong place lands between blank and pass.
    const shiftedPartial = sparseCardPage(620, 270);
    const partialRes = gradeVisual(shiftedPartial, refCard);
    expect(partialRes.score).toBeLessThan(0.75);
    expect(partialRes.pass).toBe(false);
    expect(partialRes.score).toBeGreaterThan(farRes.score ?? 0);
  });

  it("falls back cleanly to globalSsim when both images are completely uniform", () => {
    const white = PNG.sync.write(createCanvas(64, 64, WHITE));
    const res = gradeVisual(white, white);
    expect(res.score).toBe(1);
    expect(res.pass).toBe(true);
    expect(res.details).toMatchObject({
      ssim: 1,
      foregroundSsim: 1,
      layoutOverlap: 1,
      activeTileRatio: 0,
    });
  });

  it("tolerates a small padding/max-width shift (v1 false negative)", () => {
    const shifted = sparseCardPage(460 + 24, 270 + 16);
    const res = gradeVisual(shifted, refCard);
    expect(res.score).toBeGreaterThanOrEqual(0.85);
    expect(res.pass).toBe(true);
  });

  it("tolerates a font swap on a text-heavy page and keeps blank far below it", () => {
    const ref = textPage();
    const otherFont = gradeVisual(textPage(0, 0, 9, 3), ref);
    const otherFontShifted = gradeVisual(textPage(20, 12, 9, 3), ref);
    const blank = gradeVisual(PNG.sync.write(createCanvas(1280, 800, WHITE)), ref);
    expect(otherFont.score).toBeGreaterThanOrEqual(0.85);
    expect(otherFontShifted.score).toBeGreaterThanOrEqual(0.8);
    expect((otherFontShifted.score ?? 0) - (blank.score ?? 0)).toBeGreaterThan(0.4);
  });

  it("does not credit a blank page against a reference whose page background differs", () => {
    const greyRef = createCanvas(1280, 800, CARD_BG);
    fillRect(greyRef, 300, 40, 460, 280, WHITE);
    fillRect(greyRef, 320, 60, 140, 18, TEXT_DARK);
    fillRect(greyRef, 320, 200, 420, 10, TEXT_DARK);
    const ref = PNG.sync.write(greyRef);
    const blankRes = gradeVisual(PNG.sync.write(createCanvas(1280, 800, WHITE)), ref);
    expect(blankRes.details.foregroundSsim).toBe(0);
    expect(blankRes.score).toBeLessThan(0.4);
  });

  it("penalizes extra content the reference does not have", () => {
    const cluttered = createCanvas(1280, 800, WHITE);
    const base = PNG.sync.read(refCard);
    cluttered.data.set(base.data);
    fillRect(cluttered, 64, 64, 300, 600, TEXT_MUTED);
    fillRect(cluttered, 900, 64, 300, 600, TEXT_MUTED);
    const res = gradeVisual(PNG.sync.write(cluttered), refCard);
    expect(res.score).toBeLessThan(0.75);
    expect(res.pass).toBe(false);
  });

  it("is 100% deterministic across repeated runs", () => {
    const shifted = sparseCardPage(620, 270);
    const a = gradeVisual(shifted, refCard);
    const b = gradeVisual(shifted, refCard);
    expect(a.score).toBe(b.score);
    expect(a.details).toEqual(b.details);
  });
});
