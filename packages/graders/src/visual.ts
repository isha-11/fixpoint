/**
 * visual grader: similarity of the candidate's screenshot to the reference screenshot (synthetic
 * cases) or the input screenshot (real cases), at the case viewport. Metric: SSIM until M5 (E02)
 * chooses one. Pass = score ≥ 0.85. Not applicable when the case has no image to compare with.
 */
import { PNG } from "pngjs";
import { ssim } from "ssim.js";
import { PASS_THRESHOLDS, SSIM_OPTIONS, VISUAL_METRIC } from "./config.js";
import type { GraderResult } from "./types.js";

interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function decode(png: Buffer): Rgba {
  const img = PNG.sync.read(png);
  return { data: new Uint8ClampedArray(img.data), width: img.width, height: img.height };
}

/** Place `img` on a white canvas of `w`×`h` (cropping what does not fit). */
export function fitTo(img: Rgba, w: number, h: number): Rgba {
  if (img.width === w && img.height === h) return img;
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const rows = Math.min(h, img.height);
  const cols = Math.min(w, img.width);
  for (let y = 0; y < rows; y++) {
    const src = y * img.width * 4;
    data.set(img.data.subarray(src, src + cols * 4), y * w * 4);
  }
  return { data, width: w, height: h };
}

export function gradeVisual(
  candidate: Buffer | undefined,
  reference: Buffer | undefined,
): GraderResult {
  const t0 = performance.now();
  const result = (score: number | null, details: Record<string, unknown>): GraderResult => ({
    grader: "visual",
    applicable: score !== null,
    pass: score === null ? true : score >= PASS_THRESHOLDS.visual,
    score,
    details: { metric: VISUAL_METRIC, ...details },
    durationMs: Math.round(performance.now() - t0),
  });
  if (!reference) return result(null, { reason: "case has no reference or input screenshot" });
  if (!candidate) return result(0, { reason: "no candidate screenshot" });

  const ref = decode(reference);
  const raw = decode(candidate);
  const cand = fitTo(raw, ref.width, ref.height);
  const { mssim } = ssim(cand, ref, { ...SSIM_OPTIONS });
  const score = Math.min(1, Math.max(0, mssim));
  return result(score, {
    ssim: mssim,
    size: { w: ref.width, h: ref.height },
    ...(raw.width !== ref.width || raw.height !== ref.height
      ? { sizeMismatch: { candidate: { w: raw.width, h: raw.height } } }
      : {}),
  });
}
