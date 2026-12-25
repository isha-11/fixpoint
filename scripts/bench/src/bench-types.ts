import type { Category } from "./dataset.js";

export type BenchSplit = "dev" | "heldout" | "all";
export type BenchSource = "synthetic" | "real";

export interface BenchRunArgs {
  help: boolean;
  model: string;
  dataset?: string;
  split: BenchSplit;
  final: boolean;
  category?: Category;
  source?: BenchSource;
  caseIds?: string[];
  smoke: boolean;
  limit?: number;
  maxIterations: number;
  strategy: "repair" | "resample";
  temperature?: number;
  targetScore: number;
  delayMs: number;
  local: boolean;
  supportsVision: boolean;
  out?: string;
  paired: boolean;
  repeats: number;
  bootstrapSeed: number;
  bootstrapSamples: number;
}
