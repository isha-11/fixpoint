import type { GradeInput, GradeReport, Grader } from "@fixpoint/graders";
import type { Viewport } from "@fixpoint/render-harness";
import type { LanguageModel, ModelMessage } from "ai";

export interface WorkflowInput {
  /** Case identifier recorded in the GradeReport. Default `"ad-hoc"`. */
  caseId?: string;
  /** Dataset version recorded in the GradeReport. Default `"workflow"`. */
  datasetVersion?: string;
  /** Natural-language UI specification. At least one of `description` or `screenshot` is required. */
  description?: string;
  /** Target/reference screenshot PNG. At least one of `description` or `screenshot` is required. */
  screenshot?: Buffer;
  /** Target viewport dimensions. */
  viewport: Viewport;
  /** Target color scheme. Default `"light"`. */
  colorScheme?: "light" | "dark";
  /** Path recorded in `GradeReport.screenshotPath` when a candidate renders. Default `""`. */
  screenshotPath?: string;
}

export interface WorkflowTokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface GenerateCallInput {
  system: string;
  messages: ModelMessage[];
}

export interface GenerateCallOutput {
  text: string;
  usage?: WorkflowTokenUsage;
}

/**
 * Abstraction over a single LLM generation call.
 * Use `createAiSdkCaller(model, opts)` for any Vercel AI SDK `LanguageModel`, or inject a
 * custom/mock caller in tests and evals.
 */
export type ModelCaller = (input: GenerateCallInput) => Promise<GenerateCallOutput>;

export interface WorkflowStep {
  /** 1-indexed iteration number (1 = generate, 2..N = repair). */
  iteration: number;
  phase: "generate" | "repair";
  rawResponse: string;
  tsx: string;
  report: GradeReport;
  screenshot?: Buffer;
  usage?: WorkflowTokenUsage;
  durationMs: number;
}

export type StoppedReason = "target_reached" | "max_iterations";

export type WorkflowStrategy = "repair" | "resample";

export interface WorkflowResult {
  best: WorkflowStep;
  steps: WorkflowStep[];
  stoppedReason: StoppedReason;
  totalUsage: WorkflowTokenUsage;
  totalDurationMs: number;
}

export interface WorkflowOptions {
  grader: Grader;
  /** Vercel AI SDK model. Either `model` or `caller` must be provided. */
  model?: LanguageModel;
  /** Custom model caller (takes precedence over `model` if both are supplied). */
  caller?: ModelCaller;
  /** Maximum total iterations (>= 1). Iteration 1 is generate; 2..N are repair. Default `3`. */
  maxIterations?: number;
  /**
   * `"repair"` feeds grader feedback into iterations 2..N. `"resample"` is the no-feedback control:
   * every iteration is an independent generate call, so best-of-N selection is isolated from repair.
   * Use a temperature > 0 with `"resample"`, otherwise samples are near-identical. Default `"repair"`.
   */
  strategy?: WorkflowStrategy;
  /** Stop early when `!report.gatedBy && report.composite >= targetScore`. Default `0.98`. */
  targetScore?: number;
  /** Include rendered candidate screenshot in repair prompts when available and vision is enabled. Default `true`. */
  sendCandidateScreenshot?: boolean;
  /** When `false`, omit image parts from prompts so text-only models work cleanly. Default `true`. */
  supportsVision?: boolean;
  /** Sampling temperature passed to `createAiSdkCaller`. Default `0`. */
  temperature?: number;
  /** Maximum output tokens passed to `createAiSdkCaller`. */
  maxOutputTokens?: number;
  /**
   * Reuse a previously generated and graded first draft as iteration 1. The loop does not
   * call the model for iteration 1 and does not re-grade this step.
   */
  seedStep?: WorkflowStep;
  /**
   * Override candidate grading. Tests inject a fake grader; production uses `grade()`.
   */
  gradeFn?: (
    grader: Grader,
    input: GradeInput,
  ) => Promise<{ report: GradeReport; screenshot?: Buffer }>;
  /** Optional hook invoked after each iteration finishes grading. */
  onStep?: (step: WorkflowStep) => void | Promise<void>;
}
