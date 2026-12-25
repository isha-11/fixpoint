/**
 * visual grader: similarity of the candidate's screenshot to the reference screenshot (synthetic
 * cases) or the input screenshot (real cases), at the case viewport.
 *
 * Metric (`ssim-fg-v1`): combines global SSIM with foreground-aware tile SSIM and foreground
 * layout IoU over a uniform tile grid. This closes raw SSIM's sparse/light-page loophole where
 * blank or plain-filler outputs score >0.92 because 80-90% of the page is uniform background.
 * Pass = score ≥ 0.85. Not applicable when the case has no image to compare with.
 */
import { PNG } from "pngjs";
import { ssim } from "ssim.js";
import {
  PASS_THRESHOLDS,
  SSIM_OPTIONS,
  VISUAL_METRIC,
  VISUAL_TILE_SIZE,
  VISUAL_WEIGHTS,
} from "./config.js";
import type { GraderResult } from "./types.js";

interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

type Rgb = readonly [number, number, number];

const FG_CHANNEL_DIFF = 10;
const FG_PIXEL_RATIO = 0.05;
const FG_LUMA_VAR_THRESHOLD = 16; // std-dev >= 4
const TILE_C1 = (SSIM_OPTIONS.k1 * 255) ** 2;
const TILE_C2 = (SSIM_OPTIONS.k2 * 255) ** 2;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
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

/**
 * Estimate the dominant background RGB of `img` from its border pixels (including all 4 corners)
 * using quantized 6-bit/channel mode with deterministic tie-breaking.
 */
function estimateBackground(img: Rgba): Rgb {
  const { data, width: w, height: h } = img;
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    const entry = buckets.get(key);
    if (entry) {
      entry.count++;
      entry.r += r;
      entry.g += g;
      entry.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  };

  for (let x = 0; x < w; x++) {
    add(x, 0);
    if (h > 1) add(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    add(0, y);
    if (w > 1) add(w - 1, y);
  }

  let bestKey = -1;
  let best: { count: number; r: number; g: number; b: number } | undefined;
  for (const [key, entry] of buckets) {
    if (!best || entry.count > best.count || (entry.count === best.count && key < bestKey)) {
      best = entry;
      bestKey = key;
    }
  }
  if (!best) return [255, 255, 255];
  return [
    Math.round(best.r / best.count),
    Math.round(best.g / best.count),
    Math.round(best.b / best.count),
  ];
}

function isForegroundTile(
  img: Rgba,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  bg: Rgb,
): boolean {
  const { data, width: w } = img;
  const [bgR, bgG, bgB] = bg;
  const n = (x1 - x0) * (y1 - y0);
  if (n <= 0) return false;

  let diffCount = 0;
  let sumLuma = 0;
  let sumLuma2 = 0;
  for (let y = y0; y < y1; y++) {
    let i = (y * w + x0) * 4;
    for (let x = x0; x < x1; x++, i += 4) {
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const maxDiff = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
      if (maxDiff >= FG_CHANNEL_DIFF) diffCount++;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      sumLuma += luma;
      sumLuma2 += luma * luma;
    }
  }

  if (diffCount / n >= FG_PIXEL_RATIO) return true;
  const meanLuma = sumLuma / n;
  const varLuma = sumLuma2 / n - meanLuma * meanLuma;
  return varLuma >= FG_LUMA_VAR_THRESHOLD;
}

function channelSsim(
  sumA: number,
  sumB: number,
  sumA2: number,
  sumB2: number,
  sumAB: number,
  n: number,
): number {
  const muA = sumA / n;
  const muB = sumB / n;
  const varA = Math.max(0, sumA2 / n - muA * muA);
  const varB = Math.max(0, sumB2 / n - muB * muB);
  const covAB = sumAB / n - muA * muB;
  const num = (2 * muA * muB + TILE_C1) * (2 * covAB + TILE_C2);
  const den = (muA * muA + muB * muB + TILE_C1) * (varA + varB + TILE_C2);
  return den === 0 ? 1 : num / den;
}

function tileSsim(a: Rgba, b: Rgba, x0: number, y0: number, x1: number, y1: number): number {
  const { data: da, width: w } = a;
  const db = b.data;
  const n = (x1 - x0) * (y1 - y0);
  if (n <= 0) return 1;

  let sAr = 0;
  let sBr = 0;
  let sA2r = 0;
  let sB2r = 0;
  let sABr = 0;
  let sAg = 0;
  let sBg = 0;
  let sA2g = 0;
  let sB2g = 0;
  let sABg = 0;
  let sAb = 0;
  let sBb = 0;
  let sA2b = 0;
  let sB2b = 0;
  let sABb = 0;

  for (let y = y0; y < y1; y++) {
    let i = (y * w + x0) * 4;
    for (let x = x0; x < x1; x++, i += 4) {
      const ar = da[i] ?? 0;
      const ag = da[i + 1] ?? 0;
      const ab = da[i + 2] ?? 0;
      const br = db[i] ?? 0;
      const bg = db[i + 1] ?? 0;
      const bb = db[i + 2] ?? 0;

      sAr += ar;
      sBr += br;
      sA2r += ar * ar;
      sB2r += br * br;
      sABr += ar * br;

      sAg += ag;
      sBg += bg;
      sA2g += ag * ag;
      sB2g += bg * bg;
      sABg += ag * bg;

      sAb += ab;
      sBb += bb;
      sA2b += ab * ab;
      sB2b += bb * bb;
      sABb += ab * bb;
    }
  }

  const sr = channelSsim(sAr, sBr, sA2r, sB2r, sABr, n);
  const sg = channelSsim(sAg, sBg, sA2g, sB2g, sABg, n);
  const sb = channelSsim(sAb, sBb, sA2b, sB2b, sABb, n);
  return clamp01((sr + sg + sb) / 3);
}

function foregroundMetrics(
  cand: Rgba,
  ref: Rgba,
  globalSsim: number,
): { foregroundSsim: number; layoutIoU: number; activeTileRatio: number } {
  const bg = estimateBackground(ref);
  const tileSize = VISUAL_TILE_SIZE;
  const tilesX = Math.ceil(ref.width / tileSize);
  const tilesY = Math.ceil(ref.height / tileSize);
  const totalTiles = tilesX * tilesY;

  let unionCount = 0;
  let intersectionCount = 0;
  let tileSsimSum = 0;

  for (let ty = 0; ty < tilesY; ty++) {
    const y0 = ty * tileSize;
    const y1 = Math.min(ref.height, y0 + tileSize);
    for (let tx = 0; tx < tilesX; tx++) {
      const x0 = tx * tileSize;
      const x1 = Math.min(ref.width, x0 + tileSize);
      const inRef = isForegroundTile(ref, x0, y0, x1, y1, bg);
      const inCand = isForegroundTile(cand, x0, y0, x1, y1, bg);
      if (inRef || inCand) {
        unionCount++;
        if (inRef && inCand) {
          intersectionCount++;
          tileSsimSum += tileSsim(cand, ref, x0, y0, x1, y1);
        }
      }
    }
  }

  if (unionCount === 0) {
    return { foregroundSsim: globalSsim, layoutIoU: 1, activeTileRatio: 0 };
  }

  return {
    foregroundSsim: clamp01(tileSsimSum / unionCount),
    layoutIoU: clamp01(intersectionCount / unionCount),
    activeTileRatio: totalTiles > 0 ? unionCount / totalTiles : 0,
  };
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
  const globalSsim = clamp01(mssim);
  const { foregroundSsim, layoutIoU, activeTileRatio } = foregroundMetrics(cand, ref, globalSsim);
  const score = clamp01(
    VISUAL_WEIGHTS.globalSsim * globalSsim +
      VISUAL_WEIGHTS.foregroundSsim * foregroundSsim +
      VISUAL_WEIGHTS.layoutIoU * layoutIoU,
  );

  return result(score, {
    ssim: globalSsim,
    foregroundSsim,
    layoutIoU,
    activeTileRatio,
    size: { w: ref.width, h: ref.height },
    ...(raw.width !== ref.width || raw.height !== ref.height
      ? { sizeMismatch: { candidate: { w: raw.width, h: raw.height } } }
      : {}),
  });
}
