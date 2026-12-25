import { z } from "zod";

/** Contracts from docs/design/A1.md §4, as zod schemas. */

export const GRADER_IDS = ["compile", "render", "a11y", "visual", "tokens", "components"] as const;
export const GraderIdSchema = z.enum(GRADER_IDS);
export type GraderId = z.infer<typeof GraderIdSchema>;

export const WEIGHTED_GRADERS = ["visual", "a11y", "tokens", "components"] as const;
export type WeightedGrader = (typeof WEIGHTED_GRADERS)[number];

export const GraderResultSchema = z
  .object({
    grader: GraderIdSchema,
    applicable: z.boolean(),
    pass: z.boolean(),
    /** 0..1; null when `applicable` is false (nothing to count). */
    score: z.number().min(0).max(1).nullable(),
    details: z.record(z.string(), z.unknown()),
    durationMs: z.number().min(0),
  })
  .refine((r) => r.applicable === (r.score !== null), {
    message: "score must be null exactly when applicable is false",
  });
export type GraderResult = z.infer<typeof GraderResultSchema>;

export const GatedBySchema = z.enum(["compile", "render", "content"]);
export type GatedBy = z.infer<typeof GatedBySchema>;

export const GradeReportSchema = z.object({
  caseId: z.string().min(1),
  datasetVersion: z.string().min(1),
  graderVersion: z.string().min(1),
  results: z
    .array(GraderResultSchema)
    .length(GRADER_IDS.length)
    .refine((rs) => rs.every((r, i) => r.grader === GRADER_IDS[i]), {
      message: `results must list ${GRADER_IDS.join(", ")} in that order`,
    }),
  composite: z.number().min(0).max(1),
  gatedBy: GatedBySchema.optional(),
  screenshotPath: z.string(),
  /** Effective weights: 0 for a non-applicable grader, the rest renormalized to sum to 1. */
  weights: z.object({
    visual: z.number().min(0).max(1),
    a11y: z.number().min(0).max(1),
    tokens: z.number().min(0).max(1),
    components: z.number().min(0).max(1),
  }),
});
export type GradeReport = z.infer<typeof GradeReportSchema>;

export const BenchmarkCaseSchema = z.object({
  id: z.string().regex(/^(syn|real)-\d{4}$/),
  source: z.enum(["synthetic", "real"]),
  split: z.enum(["dev", "heldout"]),
  category: z.enum([
    "form",
    "data",
    "navigation",
    "marketing",
    "dashboard",
    "feedback",
    "layout",
    "dark",
  ]),
  input: z.object({
    screenshotPath: z.string().optional(),
    description: z.string().optional(),
    viewport: z.object({ w: z.number().int().positive(), h: z.number().int().positive() }),
    /** Scheme the case renders in; any category may be dark (D13). Default light. */
    colorScheme: z.enum(["light", "dark"]).optional(),
  }),
  reference: z.object({ tsxPath: z.string(), screenshotPath: z.string() }).optional(),
  license: z.object({
    spdx: z.string(),
    attribution: z.string().optional(),
    sourceUrl: z.string().optional(),
  }),
  reviewed: z.boolean(),
  tags: z.array(z.string()),
});
export type BenchmarkCase = z.infer<typeof BenchmarkCaseSchema>;
