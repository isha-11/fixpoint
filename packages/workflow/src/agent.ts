import type { ComponentSpec } from "@fixpoint/ds-adapter";
import { type Grader, grade } from "@fixpoint/graders";
import { generateText, type LanguageModel, stepCountIs, tool } from "ai";
import { z } from "zod";
import { extractTsx } from "./extract.js";
import { formatGradeFeedback } from "./feedback.js";
import { buildGenerateMessages, buildSystemPrompt } from "./prompt.js";
import type {
  StoppedReason,
  WorkflowInput,
  WorkflowResult,
  WorkflowStep,
  WorkflowTokenUsage,
} from "./types.js";

const DEFAULT_CASE_ID = "ad-hoc";
const DEFAULT_DATASET_VERSION = "workflow";
const DEFAULT_MAX_CALLS = 3;
const DEFAULT_TARGET_SCORE = 0.98;
const DEFAULT_TEMPERATURE = 0;
const MAX_INSPECT_COMPONENTS = 15;
const MAX_PROPS_PER_COMPONENT = 20;

export interface AgentToolCallRecord {
  step: number;
  toolName: "inspect_components" | "evaluate_candidate";
  summary: string;
  durationMs: number;
}

export interface AgentResult extends WorkflowResult {
  llmCalls: number;
  toolCalls: AgentToolCallRecord[];
}

export interface AgentOptions {
  grader: Grader;
  model: LanguageModel;
  /** Maximum total LLM calls/turns (>= 1), matching `maxIterations` in `runWorkflow`. Default `3`. */
  maxCalls?: number;
  /** Stop early when `!report.gatedBy && report.composite >= targetScore`. Default `0.98`. */
  targetScore?: number;
  /** When `false`, omit image parts from prompts so text-only models work cleanly. Default `true`. */
  supportsVision?: boolean;
  /**
   * Return the rendered candidate screenshot from `evaluate_candidate` as an image part, matching
   * the fixed workflow's `sendCandidateScreenshot`. Ignored when `supportsVision` is `false`. Default `true`.
   */
  sendCandidateScreenshot?: boolean;
  /** Sampling temperature passed to `generateText`. Default `0`. */
  temperature?: number;
  /** Maximum output tokens passed to `generateText`. */
  maxOutputTokens?: number;
  /** Optional hook invoked after each candidate evaluation finishes grading. */
  onStep?: (step: WorkflowStep) => void | Promise<void>;
  /** Optional hook invoked after each tool call finishes executing. */
  onToolCall?: (record: AgentToolCallRecord) => void | Promise<void>;
  /** Optional hook invoked once with total token usage across all LLM steps. */
  onUsage?: (usage: WorkflowTokenUsage) => void;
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

function validateAgentArgs(input: WorkflowInput, opts: AgentOptions): void {
  const hasDescription =
    typeof input.description === "string" && input.description.trim().length > 0;
  const hasScreenshot = Buffer.isBuffer(input.screenshot) && input.screenshot.length > 0;
  if (!hasDescription && !hasScreenshot) {
    throw new Error("WorkflowInput must provide at least one of `description` or `screenshot`.");
  }

  const maxCalls = opts.maxCalls ?? DEFAULT_MAX_CALLS;
  if (!Number.isInteger(maxCalls) || maxCalls < 1) {
    throw new Error(`maxCalls must be an integer >= 1 (received ${String(maxCalls)}).`);
  }
}

function buildAgentSystemPrompt(
  basePrompt: string,
  maxCalls: number,
  targetScore: number,
  returnsScreenshot: boolean,
): string {
  return [
    basePrompt,
    "",
    "## Autonomous Tool-Calling Mode",
    `You have a strict budget of at most ${maxCalls} total model turn(s).`,
    "Available tools:",
    "- `inspect_components`: Look up exact shadcn/ui component names, import paths, and prop signatures on demand (filter by `query` and/or `names`).",
    `- \`evaluate_candidate\`: Compile, render, and grade a complete TSX module. Returns \`{ composite, gatedBy, targetReached, feedback }\`${returnsScreenshot ? " plus the rendered candidate screenshot to compare against the target" : ""}.`,
    "",
    "Strategy:",
    `- Use your ${maxCalls} turn(s) wisely: inspect components only when unsure of prop signatures, call \`evaluate_candidate\` with complete runnable TSX, and repair every reported issue within budget.`,
    `- If \`evaluate_candidate\` returns \`targetReached: true\` (ungated composite >= ${targetScore.toFixed(2)}), stop immediately.`,
  ].join("\n");
}

function filterComponents(
  all: readonly ComponentSpec[],
  params: { query?: string | undefined; names?: readonly string[] | undefined },
): ComponentSpec[] {
  const names = params.names?.map((n) => n.trim().toLowerCase()).filter((n) => n.length > 0) ?? [];
  const query = params.query?.trim().toLowerCase() ?? "";

  let matches = [...all];
  if (names.length > 0) {
    const nameSet = new Set(names);
    matches = matches.filter((c) => nameSet.has(c.name.toLowerCase()));
  }
  if (query.length > 0) {
    matches = matches.filter((c) => {
      if (c.name.toLowerCase().includes(query)) return true;
      if (c.importPath.toLowerCase().includes(query)) return true;
      if (c.docs?.toLowerCase().includes(query)) return true;
      return c.props.some((p) => p.name.toLowerCase().includes(query));
    });
  }

  return matches.sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAX_INSPECT_COMPONENTS);
}

function looksLikeTsx(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0) return false;
  return (
    /```(?:tsx|typescript|ts|jsx)?/i.test(trimmed) ||
    /\bexport\s+default\b/.test(trimmed) ||
    /^\s*import\s+/.test(trimmed)
  );
}

function normalizeUsage(usage: {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
  totalTokens?: number | undefined;
}): WorkflowTokenUsage {
  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  const totalTokens = usage.totalTokens ?? inputTokens + outputTokens;
  return { inputTokens, outputTokens, totalTokens };
}

/**
 * Run an autonomous tool-calling agent loop on the same LLM call budget (`maxCalls`)
 * as `runWorkflow`'s `maxIterations`, exposing `inspect_components` and `evaluate_candidate`
 * tools via the Vercel AI SDK.
 */
export async function runAgent(input: WorkflowInput, opts: AgentOptions): Promise<AgentResult> {
  validateAgentArgs(input, opts);

  const maxCalls = opts.maxCalls ?? DEFAULT_MAX_CALLS;
  const targetScore = opts.targetScore ?? DEFAULT_TARGET_SCORE;
  const supportsVision = opts.supportsVision ?? true;
  const sendCandidateScreenshot = supportsVision && (opts.sendCandidateScreenshot ?? true);
  const temperature = opts.temperature ?? DEFAULT_TEMPERATURE;
  const caseId = input.caseId ?? DEFAULT_CASE_ID;
  const datasetVersion = input.datasetVersion ?? DEFAULT_DATASET_VERSION;
  const screenshotPath = input.screenshotPath ?? "";

  const tStart = performance.now();
  const baseSystem = await buildSystemPrompt(opts.grader.adapter);
  const system = buildAgentSystemPrompt(baseSystem, maxCalls, targetScore, sendCandidateScreenshot);
  const messages = buildGenerateMessages(input, { supportsVision });

  const steps: WorkflowStep[] = [];
  const toolCalls: AgentToolCallRecord[] = [];
  let best: WorkflowStep | undefined;
  let targetReached = false;
  let currentLlmStep = 1;
  let cachedComponents: ComponentSpec[] | undefined;

  async function evaluateAndRecord(rawText: string): Promise<{
    step: WorkflowStep;
    targetReached: boolean;
  }> {
    const tStep = performance.now();
    const tsx = extractTsx(rawText);
    const graded = await grade(opts.grader, {
      caseId,
      datasetVersion,
      tsx,
      viewport: input.viewport,
      ...(input.colorScheme ? { colorScheme: input.colorScheme } : {}),
      ...(input.screenshot ? { referencePng: input.screenshot } : {}),
      screenshotPath,
    });

    const iteration = steps.length + 1;
    const step: WorkflowStep = {
      iteration,
      phase: iteration === 1 ? "generate" : "repair",
      rawResponse: rawText,
      tsx,
      report: graded.report,
      ...(graded.screenshot ? { screenshot: graded.screenshot } : {}),
      durationMs: Math.round(performance.now() - tStep),
    };

    steps.push(step);
    if (!best || isBetterStep(step, best)) {
      best = step;
    }

    if (opts.onStep) {
      await opts.onStep(step);
    }

    const reached = !step.report.gatedBy && step.report.composite >= targetScore;
    if (reached) {
      targetReached = true;
    }

    return { step, targetReached: reached };
  }

  const tools = {
    inspect_components: tool({
      description:
        "Inspect available shadcn/ui design-system components, their import paths, and prop signatures (returns up to 15 matching components).",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Case-insensitive substring to match component name, import path, or props."),
        names: z
          .array(z.string())
          .optional()
          .describe(
            "Exact component names (case-insensitive) to inspect, e.g. ['Button', 'Card'].",
          ),
      }),
      execute: async ({ query, names }) => {
        const tTool = performance.now();
        if (!cachedComponents) {
          cachedComponents = await opts.grader.adapter.components();
        }
        const matched = filterComponents(cachedComponents, { query, names });
        const components = matched.map((c) => ({
          name: c.name,
          importPath: c.importPath,
          props: c.props
            .slice(0, MAX_PROPS_PER_COMPONENT)
            .map((p) => `${p.name}${p.required ? "" : "?"}: ${p.type}`),
        }));

        const record: AgentToolCallRecord = {
          step: currentLlmStep,
          toolName: "inspect_components",
          summary: `matched ${components.length} component(s)${
            names?.length ? ` [names=${names.join(",")}]` : ""
          }${query ? ` [query=${query}]` : ""}`,
          durationMs: Math.round(performance.now() - tTool),
        };
        toolCalls.push(record);
        if (opts.onToolCall) {
          await opts.onToolCall(record);
        }

        return { count: components.length, components };
      },
    }),

    evaluate_candidate: tool({
      description:
        "Compile, render, and grade a candidate TSX module against Fixpoint's graders. Returns composite score, gating status, whether target score was reached, and actionable feedback.",
      inputSchema: z.object({
        tsx: z.string().describe("Complete self-contained TSX module to evaluate."),
      }),
      execute: async ({ tsx }) => {
        const tTool = performance.now();
        const { step, targetReached: reached } = await evaluateAndRecord(tsx);
        const feedback = formatGradeFeedback(step.report);

        const gatedSuffix = step.report.gatedBy ? ` (gated: ${step.report.gatedBy})` : "";
        const targetSuffix = reached ? " [target_reached]" : "";
        const record: AgentToolCallRecord = {
          step: currentLlmStep,
          toolName: "evaluate_candidate",
          summary: `composite=${step.report.composite.toFixed(3)}${gatedSuffix}${targetSuffix}`,
          durationMs: Math.round(performance.now() - tTool),
        };
        toolCalls.push(record);
        if (opts.onToolCall) {
          await opts.onToolCall(record);
        }

        return {
          composite: step.report.composite,
          gatedBy: step.report.gatedBy ?? null,
          targetReached: reached,
          feedback,
          ...(sendCandidateScreenshot && step.screenshot
            ? { screenshotBase64: step.screenshot.toString("base64") }
            : {}),
        };
      },
      toModelOutput: ({ output }) => {
        const { screenshotBase64, ...rest } = output;
        if (!screenshotBase64) {
          return { type: "json", value: rest };
        }
        return {
          type: "content",
          value: [
            { type: "text", text: JSON.stringify(rest) },
            { type: "text", text: "Current rendered candidate screenshot:" },
            {
              type: "file",
              mediaType: "image/png",
              data: { type: "data", data: screenshotBase64 },
            },
          ],
        };
      },
    }),
  };

  const res = await generateText({
    model: opts.model,
    system,
    messages,
    tools,
    stopWhen: [stepCountIs(maxCalls), () => targetReached],
    temperature,
    ...(opts.maxOutputTokens !== undefined ? { maxOutputTokens: opts.maxOutputTokens } : {}),
    onStepFinish: () => {
      currentLlmStep += 1;
    },
  });

  const totalUsage = normalizeUsage(res.totalUsage);
  if (opts.onUsage) {
    opts.onUsage(totalUsage);
  }

  // Fallback / post-run grading so the agent always returns a graded WorkflowStep,
  // and any unevaluated final TSX emitted as plain text is still graded.
  const finalText = res.text ?? "";
  if (steps.length === 0) {
    await evaluateAndRecord(finalText.trim().length > 0 ? finalText : "");
  } else if (looksLikeTsx(finalText)) {
    const extractedFinal = extractTsx(finalText).trim();
    const alreadyEvaluated = steps.some((s) => s.tsx.trim() === extractedFinal);
    if (extractedFinal.length > 0 && !alreadyEvaluated) {
      await evaluateAndRecord(finalText);
    }
  }

  const finalBest = best as WorkflowStep;
  const stoppedReason: StoppedReason =
    !finalBest.report.gatedBy && finalBest.report.composite >= targetScore
      ? "target_reached"
      : "max_iterations";

  return {
    best: finalBest,
    steps,
    stoppedReason,
    totalUsage,
    totalDurationMs: Math.round(performance.now() - tStart),
    llmCalls: res.steps.length,
    toolCalls,
  };
}
