/**
 * Grader v1 configuration (docs/design/A1.md §4, ADR 0007). Changing any weight, threshold or
 * rule here changes what the benchmark measures: bump GRADERS_VERSION.
 */
import { HARNESS_VERSION } from "@fixpoint/render-harness";
import type { WeightedGrader } from "./types.js";

export const GRADERS_VERSION = "1.2.0";

/**
 * `graderVersion` in every GradeReport. It includes the render harness version: a harness
 * change (image, fonts, Chromium, determinism settings, probe step) is a grader change.
 */
export const GRADER_VERSION = `${GRADERS_VERSION}+harness.${HARNESS_VERSION}`;

export const COMPOSITE_WEIGHTS: Readonly<Record<WeightedGrader, number>> = Object.freeze({
  visual: 0.35,
  a11y: 0.25,
  tokens: 0.2,
  components: 0.2,
});

export const PASS_THRESHOLDS = Object.freeze({
  visual: 0.85,
  tokens: 0.9,
  components: 0.9,
});

/** axe-core rule tags the a11y grader runs (WCAG 2.2 AA and everything below it). */
export const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] as const;

/** a11y score = max(0, 1 − Σw / A11Y_DIVISOR), one w per violated rule. */
export const A11Y_IMPACT_WEIGHTS = Object.freeze({
  critical: 4,
  serious: 3,
  moderate: 2,
  minor: 1,
});
export const A11Y_DIVISOR = 10;
/** Impacts that fail the a11y grader. */
export const A11Y_BLOCKING_IMPACTS: ReadonlySet<string> = new Set(["critical", "serious"]);

/**
 * Visual metric (`ssim-fg-v2`): global SSIM plus foreground tile SSIM and layout overlap, both
 * computed on a grayscale image box-downsampled by `VISUAL_DOWNSAMPLE` so glyph and font
 * differences blur into text bands, and both shift-tolerant up to `VISUAL_SHIFT_TOLERANCE_PX`.
 * A foreground tile only earns credit from a foreground window in the other image, so blank and
 * plain-filler outputs still score near zero on the foreground terms (the v1 loophole stays closed).
 * ssim.js options are pinned here (they are v5's defaults: the authors' reference config).
 */
export const VISUAL_METRIC = "ssim-fg-v2" as const;
export const VISUAL_WEIGHTS = Object.freeze({
  globalSsim: 0.3,
  foregroundSsim: 0.5,
  layoutOverlap: 0.2,
} as const);
/** Box-downsampling factor applied before tile comparison. */
export const VISUAL_DOWNSAMPLE = 4;
/** Tile edge in full-resolution pixels (must be a multiple of `VISUAL_DOWNSAMPLE`). */
export const VISUAL_TILE_SIZE = 32;
/** Max offset searched per tile, and the layout-overlap neighbourhood, in full-resolution pixels. */
export const VISUAL_SHIFT_TOLERANCE_PX = 32;
/** Search step in full-resolution pixels (must be a multiple of `VISUAL_DOWNSAMPLE`). */
export const VISUAL_SHIFT_STEP_PX = 4;
export const SSIM_OPTIONS = Object.freeze({
  ssim: "gaussian",
  downsample: "wang",
  rgb2grayVersion: "matlab",
  windowSize: 11,
  k1: 0.01,
  k2: 0.03,
  bitDepth: 8,
} as const);

/** Upper bound on the `tsc` run for one candidate. */
export const COMPILE_TIMEOUT_MS = 30_000;

/** Composite scores are rounded to this many decimals. */
export const SCORE_DECIMALS = 4;
