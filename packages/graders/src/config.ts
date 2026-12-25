/**
 * Grader v1 configuration (docs/design/A1.md §4, ADR 0007). Changing any weight, threshold or
 * rule here changes what the benchmark measures: bump GRADERS_VERSION.
 */
import { HARNESS_VERSION } from "@fixpoint/render-harness";
import type { WeightedGrader } from "./types.js";

export const GRADERS_VERSION = "1.1.0";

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
 * Visual metric (`ssim-fg-v1`): combines global SSIM with foreground-aware tile SSIM and
 * foreground layout IoU over a uniform `VISUAL_TILE_SIZE`×`VISUAL_TILE_SIZE` grid so sparse
 * light pages cannot pass with blank or plain-filler outputs.
 * ssim.js options are pinned here (they are v5's defaults: the authors' reference config).
 */
export const VISUAL_METRIC = "ssim-fg-v1" as const;
export const VISUAL_WEIGHTS = Object.freeze({
  globalSsim: 0.3,
  foregroundSsim: 0.5,
  layoutIoU: 0.2,
} as const);
export const VISUAL_TILE_SIZE = 16;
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
