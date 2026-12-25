import { grade } from "@fixpoint/graders";
import { generateText, type LanguageModel } from "ai";
import { extractTsx } from "./extract.js";
import { buildGenerateMessages, buildRepairMessages, buildSystemPrompt } from "./prompt.js";
import type {
  ModelCaller,
  StoppedReason,
  WorkflowInput,
  WorkflowOptions,
  WorkflowResult,
  WorkflowStep,
  WorkflowTokenUsage,
} from "./types.js";

const DEFAULT_CASE_ID = "ad-hoc";
const DEFAULT_DATASET_VERSION = "workflow";
const DEFAULT_MAX_ITERATIONS = 3;
const DEFAULT_TARGET_SCORE = 0.98;
const DEFAULT_TEMPERATURE = 0;

export interface AiSdkCallerOptions {
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * Wrap any Vercel AI SDK `LanguageModel` into a `ModelCaller`.
 */
export function createAiSdkCaller(
  model: LanguageModel,
  opts: AiSdkCallerOptions = {},
): ModelCaller {
  const temperature = opts.temperature ?? DEFAULT_TEMPERATURE;
  return async ({ system, messages }) => {
    const res = await generateText({
      model,
      system,
      messages,
      temperature,
      ...(opts.maxOutputTokens !== undefined ? { maxOutputTokens: opts.maxOutputTokens } : {}),
    });

    const inputTokens = res.usage.inputTokens ?? 0;
    const outputTokens = res.usage.outputTokens ?? 0;
    const totalTokens = res.usage.totalTokens ?? inputTokens + outputTokens;

    return {
      text: res.text,
      usage: {
        inputTokens,
        outputTokens,
        totalTokens,
      },
    };
  };
}

function isBetterStep(candidate: WorkflowStep, currentBest: WorkflowStep): boolean {
  if (candidate.report.composite > currentBest.report.composite) return true;
  if (
    candidate.report.composite === currentBest.report.composite &&
    currentBest.report.gatedBy !== undefined &&
    candidate.report.gatedBy === undefined
  ) {
    return true;
  }
  return false;
}

function validateArgs(input: WorkflowInput, opts: WorkflowOptions): void {
  const hasDescription =
    typeof input.description === "string" && input.description.trim().length > 0;
  const hasScreenshot = Buffer.isBuffer(input.screenshot) && input.screenshot.length > 0;
  if (!hasDescription && !hasScreenshot) {
    throw new Error("WorkflowInput must provide at least one of `description` or `screenshot`.");
  }

  if (!opts.caller && !opts.model) {
    throw new Error("WorkflowOptions must provide either `caller` or `model`.");
  }

  const maxIterations = opts.maxIterations ?? DEFAULT_MAX_ITERATIONS;
  if (!Number.isInteger(maxIterations) || maxIterations < 1) {
    throw new Error(`maxIterations must be an integer >= 1 (received ${String(maxIterations)}).`);
  }
}

/**
 * Run Fixpoint's fixed `generate -> render -> grade -> repair` loop up to `maxIterations`,
 * stopping early when an ungated candidate meets `targetScore` and always returning the
 * highest-scoring candidate seen across all iterations.
 */
export async function runWorkflow(
  input: WorkflowInput,
  opts: WorkflowOptions,
): Promise<WorkflowResult> {
  validateArgs(input, opts);

  const maxIterations = opts.maxIterations ?? DEFAULT_MAX_ITERATIONS;
  const targetScore = opts.targetScore ?? DEFAULT_TARGET_SCORE;
  const supportsVision = opts.supportsVision ?? true;
  const sendCandidateScreenshot = opts.sendCandidateScreenshot ?? true;
  const strategy = opts.strategy ?? "repair";
  const caseId = input.caseId ?? DEFAULT_CASE_ID;
  const datasetVersion = input.datasetVersion ?? DEFAULT_DATASET_VERSION;
  const screenshotPath = input.screenshotPath ?? "";

  const caller: ModelCaller =
    opts.caller ??
    createAiSdkCaller(opts.model as LanguageModel, {
      ...(opts.temperature !== undefined ? { temperature: opts.temperature } : {}),
      ...(opts.maxOutputTokens !== undefined ? { maxOutputTokens: opts.maxOutputTokens } : {}),
    });

  const tStart = performance.now();
  const system = await buildSystemPrompt(opts.grader.adapter);

  const steps: WorkflowStep[] = [];
  let best: WorkflowStep | undefined;
  let stoppedReason: StoppedReason = "max_iterations";
  const totalUsage: WorkflowTokenUsage = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const tStep = performance.now();
    const phase = iteration === 1 || strategy === "resample" ? "generate" : "repair";
    const previous = steps[steps.length - 1];

    const messages =
      phase === "generate" || !previous
        ? buildGenerateMessages(input, { supportsVision })
        : buildRepairMessages({
            input,
            previousTsx: previous.tsx,
            report: previous.report,
            ...(previous.screenshot ? { candidateScreenshot: previous.screenshot } : {}),
            iteration,
            supportsVision,
            sendCandidateScreenshot,
          });

    const response = await caller({ system, messages });
    const tsx = extractTsx(response.text);

    const graded = await grade(opts.grader, {
      caseId,
      datasetVersion,
      tsx,
      viewport: input.viewport,
      ...(input.colorScheme ? { colorScheme: input.colorScheme } : {}),
      ...(input.screenshot ? { referencePng: input.screenshot } : {}),
      screenshotPath,
    });

    if (response.usage) {
      totalUsage.inputTokens += response.usage.inputTokens;
      totalUsage.outputTokens += response.usage.outputTokens;
      totalUsage.totalTokens += response.usage.totalTokens;
    }

    const step: WorkflowStep = {
      iteration,
      phase,
      rawResponse: response.text,
      tsx,
      report: graded.report,
      ...(graded.screenshot ? { screenshot: graded.screenshot } : {}),
      ...(response.usage ? { usage: response.usage } : {}),
      durationMs: Math.round(performance.now() - tStep),
    };

    steps.push(step);
    if (!best || isBetterStep(step, best)) {
      best = step;
    }

    if (opts.onStep) {
      await opts.onStep(step);
    }

    if (!step.report.gatedBy && step.report.composite >= targetScore) {
      stoppedReason = "target_reached";
      break;
    }
  }

  return {
    best: best as WorkflowStep,
    steps,
    stoppedReason,
    totalUsage,
    totalDurationMs: Math.round(performance.now() - tStart),
  };
}
