/**
 * visual grader: similarity of the candidate's screenshot to the reference screenshot (synthetic
 * cases) or the input screenshot (real cases), at the case viewport.
 *
 * Metric (`ssim-fg-v2`): global SSIM plus foreground tile SSIM and layout overlap. The tile terms
 * run on a box-downsampled grayscale image (so glyph/font differences blur into text bands) and
 * search small offsets (so a 24px padding change is not scored like a wrong layout). A foreground
 * tile only earns credit from a foreground window in the other image, and both directions are
 * scored, so blank/filler outputs stay near zero and extra content is penalized.
 * Pass = score ≥ 0.85. Not applicable when the case has no image to compare with.
 */
import { PNG } from "pngjs";
import { ssim } from "ssim.js";
import {
  PASS_THRESHOLDS,
  SSIM_OPTIONS,
  VISUAL_DOWNSAMPLE,
  VISUAL_METRIC,
  VISUAL_SHIFT_STEP_PX,
  VISUAL_SHIFT_TOLERANCE_PX,
  VISUAL_TILE_SIZE,
  VISUAL_WEIGHTS,
} from "./config.js";
import type { GraderResult } from "./types.js";

interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

interface Gray {
  data: Float32Array;
  width: number;
  height: number;
}

type Rgb = readonly [number, number, number];

const FG_LUMA_DIFF = 10;
const FG_PIXEL_RATIO = 0.05;
const FG_LUMA_VAR_THRESHOLD = 16; // std-dev >= 4
const TILE_C1 = (SSIM_OPTIONS.k1 * 255) ** 2;
const TILE_C2 = (SSIM_OPTIONS.k2 * 255) ** 2;

const TILE = VISUAL_TILE_SIZE / VISUAL_DOWNSAMPLE;
const SHIFT = VISUAL_SHIFT_TOLERANCE_PX / VISUAL_DOWNSAMPLE;
const STEP = VISUAL_SHIFT_STEP_PX / VISUAL_DOWNSAMPLE;
const LAYOUT_NEIGHBOURHOOD = Math.ceil(VISUAL_SHIFT_TOLERANCE_PX / VISUAL_TILE_SIZE);

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Clamp and drop float noise so identical images score exactly 1. */
function score01(v: number): number {
  return Math.round(clamp01(v) * 1e6) / 1e6;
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

function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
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

/** Grayscale (luma) image box-averaged over `factor`×`factor` blocks. */
function downsampleGray(img: Rgba, factor: number): Gray {
  const w = Math.ceil(img.width / factor);
  const h = Math.ceil(img.height / factor);
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const yEnd = Math.min(img.height, (y + 1) * factor);
    for (let x = 0; x < w; x++) {
      const xEnd = Math.min(img.width, (x + 1) * factor);
      let sum = 0;
      let n = 0;
      for (let yy = y * factor; yy < yEnd; yy++) {
        let i = (yy * img.width + x * factor) * 4;
        for (let xx = x * factor; xx < xEnd; xx++, i += 4) {
          sum += luma(img.data[i] ?? 0, img.data[i + 1] ?? 0, img.data[i + 2] ?? 0);
          n++;
        }
      }
      data[y * w + x] = n > 0 ? sum / n : 0;
    }
  }
  return { data, width: w, height: h };
}

function isForegroundWindow(g: Gray, x0: number, y0: number, bgLuma: number): boolean {
  const { data, width: w } = g;
  const n = TILE * TILE;
  let diffCount = 0;
  let sum = 0;
  let sum2 = 0;
  for (let y = y0; y < y0 + TILE; y++) {
    let i = y * w + x0;
    for (let x = x0; x < x0 + TILE; x++, i++) {
      const v = data[i] ?? 0;
      if (Math.abs(v - bgLuma) >= FG_LUMA_DIFF) diffCount++;
      sum += v;
      sum2 += v * v;
    }
  }
  if (diffCount / n >= FG_PIXEL_RATIO) return true;
  const mean = sum / n;
  return sum2 / n - mean * mean >= FG_LUMA_VAR_THRESHOLD;
}

function windowSsim(a: Gray, ax: number, ay: number, b: Gray, bx: number, by: number): number {
  const n = TILE * TILE;
  let sA = 0;
  let sB = 0;
  let sA2 = 0;
  let sB2 = 0;
  let sAB = 0;
  for (let dy = 0; dy < TILE; dy++) {
    let ia = (ay + dy) * a.width + ax;
    let ib = (by + dy) * b.width + bx;
    for (let dx = 0; dx < TILE; dx++, ia++, ib++) {
      const va = a.data[ia] ?? 0;
      const vb = b.data[ib] ?? 0;
      sA += va;
      sB += vb;
      sA2 += va * va;
      sB2 += vb * vb;
      sAB += va * vb;
    }
  }
  const muA = sA / n;
  const muB = sB / n;
  const varA = Math.max(0, sA2 / n - muA * muA);
  const varB = Math.max(0, sB2 / n - muB * muB);
  const cov = sAB / n - muA * muB;
  const num = (2 * muA * muB + TILE_C1) * (2 * cov + TILE_C2);
  const den = (muA * muA + muB * muB + TILE_C1) * (varA + varB + TILE_C2);
  return den === 0 ? 1 : clamp01(num / den);
}

/** Memoized "is the TILE×TILE window at (x, y) foreground" for one image. */
function foregroundCache(g: Gray, bgLuma: number): (x: number, y: number) => boolean {
  const cache = new Map<number, boolean>();
  return (x, y) => {
    const key = y * g.width + x;
    let hit = cache.get(key);
    if (hit === undefined) {
      hit = isForegroundWindow(g, x, y, bgLuma);
      cache.set(key, hit);
    }
    return hit;
  };
}

/** Best SSIM between the tile of `src` at (sx, sy) and any foreground window of `dst` within the shift tolerance. */
function bestShiftedMatch(
  src: Gray,
  sx: number,
  sy: number,
  dst: Gray,
  dstFg: (x: number, y: number) => boolean,
): number {
  let best = dstFg(sx, sy) ? windowSsim(src, sx, sy, dst, sx, sy) : 0;
  if (best >= 1) return 1;
  for (let dy = -SHIFT; dy <= SHIFT; dy += STEP) {
    const y = sy + dy;
    if (y < 0 || y + TILE > dst.height) continue;
    for (let dx = -SHIFT; dx <= SHIFT; dx += STEP) {
      const x = sx + dx;
      if ((dx === 0 && dy === 0) || x < 0 || x + TILE > dst.width) continue;
      if (!dstFg(x, y)) continue;
      const s = windowSsim(src, sx, sy, dst, x, y);
      if (s > best) {
        best = s;
        if (best >= 1) return 1;
      }
    }
  }
  return best;
}

function foregroundMetrics(
  candRgba: Rgba,
  refRgba: Rgba,
  globalSsim: number,
): { foregroundSsim: number; layoutOverlap: number; activeTileRatio: number } {
  // Each image is segmented against its own page background: a white page against an #f4f4f4
  // reference must not turn every candidate tile into foreground.
  const ref = downsampleGray(refRgba, VISUAL_DOWNSAMPLE);
  const cand = downsampleGray(candRgba, VISUAL_DOWNSAMPLE);
  const refFg = foregroundCache(ref, luma(...estimateBackground(refRgba)));
  const candFg = foregroundCache(cand, luma(...estimateBackground(candRgba)));

  const tilesX = Math.floor(ref.width / TILE);
  const tilesY = Math.floor(ref.height / TILE);
  const totalTiles = tilesX * tilesY;
  const refTiles = new Uint8Array(totalTiles);
  const candTiles = new Uint8Array(totalTiles);
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      refTiles[ty * tilesX + tx] = refFg(tx * TILE, ty * TILE) ? 1 : 0;
      candTiles[ty * tilesX + tx] = candFg(tx * TILE, ty * TILE) ? 1 : 0;
    }
  }

  const hasNeighbour = (tiles: Uint8Array, tx: number, ty: number): boolean => {
    for (let ny = ty - LAYOUT_NEIGHBOURHOOD; ny <= ty + LAYOUT_NEIGHBOURHOOD; ny++) {
      if (ny < 0 || ny >= tilesY) continue;
      for (let nx = tx - LAYOUT_NEIGHBOURHOOD; nx <= tx + LAYOUT_NEIGHBOURHOOD; nx++) {
        if (nx < 0 || nx >= tilesX) continue;
        if (tiles[ny * tilesX + nx]) return true;
      }
    }
    return false;
  };

  let fgCount = 0;
  let covered = 0;
  let ssimSum = 0;
  let unionCount = 0;
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const idx = ty * tilesX + tx;
      const inRef = refTiles[idx] === 1;
      const inCand = candTiles[idx] === 1;
      if (inRef || inCand) unionCount++;
      const x = tx * TILE;
      const y = ty * TILE;
      if (inRef) {
        fgCount++;
        if (hasNeighbour(candTiles, tx, ty)) covered++;
        ssimSum += bestShiftedMatch(ref, x, y, cand, candFg);
      }
      if (inCand) {
        fgCount++;
        if (hasNeighbour(refTiles, tx, ty)) covered++;
        ssimSum += bestShiftedMatch(cand, x, y, ref, refFg);
      }
    }
  }

  if (fgCount === 0) {
    return { foregroundSsim: globalSsim, layoutOverlap: 1, activeTileRatio: 0 };
  }

  return {
    foregroundSsim: score01(ssimSum / fgCount),
    layoutOverlap: score01(covered / fgCount),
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
  const globalSsim = score01(mssim);
  const { foregroundSsim, layoutOverlap, activeTileRatio } = foregroundMetrics(
    cand,
    ref,
    globalSsim,
  );
  const score = score01(
    VISUAL_WEIGHTS.globalSsim * globalSsim +
      VISUAL_WEIGHTS.foregroundSsim * foregroundSsim +
      VISUAL_WEIGHTS.layoutOverlap * layoutOverlap,
  );

  return result(score, {
    ssim: globalSsim,
    foregroundSsim,
    layoutOverlap,
    activeTileRatio,
    size: { w: ref.width, h: ref.height },
    ...(raw.width !== ref.width || raw.height !== ref.height
      ? { sizeMismatch: { candidate: { w: raw.width, h: raw.height } } }
      : {}),
  });
}
