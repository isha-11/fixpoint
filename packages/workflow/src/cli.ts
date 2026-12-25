import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createGrader } from "@fixpoint/graders";
import { createProviderRegistry, type ExecutionMode } from "@fixpoint/providers";
import type { Viewport } from "@fixpoint/render-harness";
import { loadEnvFiles } from "./env.js";
import { runWorkflow } from "./loop.js";
import { createProviderCaller } from "./provider-caller.js";
import type { WorkflowInput } from "./types.js";

const DEFAULT_VIEWPORT: Viewport = { w: 1280, h: 800 };
const DEFAULT_MAX_ITERATIONS = 3;
const DEFAULT_TARGET_SCORE = 0.98;

export interface WorkflowCliArgs {
  help: boolean;
  models: string[];
  mode: ExecutionMode;
  description?: string;
  screenshot?: string;
  viewport: Viewport;
  colorScheme: "light" | "dark";
  maxIterations: number;
  targetScore: number;
  local: boolean;
  supportsVision: boolean;
  out?: string;
}

export const WORKFLOW_CLI_USAGE = `Usage: pnpm workflow:run --model <provider:modelId> [options]

Options:
  --model <provider:modelId>   Model spec (repeatable; required)
  --mode <benchmark|app>       Execution policy mode (default: benchmark)
  --description <text>         Natural-language UI specification
  --screenshot <path>          Path to target/reference PNG screenshot
  --viewport <WxH>             Viewport dimensions (default: 1280x800)
  --color-scheme <light|dark>  Target color scheme (default: light)
  --max-iterations <N>         Maximum iterations >= 1 (default: 3)
  --target-score <0..1>        Early-stop target composite score (default: 0.98)
  --local                      Use local host Chromium render mode instead of Docker
  --no-vision                  Disable image inputs for text-only models
  --out <dir>                  Output directory for best.tsx, best.png, and trace.json
  -h, --help                   Show this help message
`;

function parseViewport(raw: string): Viewport {
  const match = /^(\d+)x(\d+)$/i.exec(raw.trim());
  if (!match) {
    throw new Error(`Invalid --viewport "${raw}": expected <width>x<height> (e.g. 1280x800).`);
  }
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0) {
    throw new Error(`Invalid --viewport "${raw}": width and height must be positive integers.`);
  }
  return { w, h };
}

function parseMode(raw: string): ExecutionMode {
  if (raw === "benchmark" || raw === "app") {
    return raw;
  }
  throw new Error(`Invalid --mode "${raw}": expected "benchmark" or "app".`);
}

function parseColorScheme(raw: string): "light" | "dark" {
  if (raw === "light" || raw === "dark") {
    return raw;
  }
  throw new Error(`Invalid --color-scheme "${raw}": expected "light" or "dark".`);
}

function parseMaxIterations(raw: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid --max-iterations "${raw}": expected an integer >= 1.`);
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Invalid --max-iterations "${raw}": expected an integer >= 1.`);
  }
  return value;
}

function parseTargetScore(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error(`Invalid --target-score "${raw}": expected a number in [0, 1].`);
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`Invalid --target-score "${raw}": expected a number in [0, 1].`);
  }
  return value;
}

export function parseWorkflowCliArgs(argv: string[]): WorkflowCliArgs {
  const { values } = parseArgs({
    args: argv,
    strict: true,
    allowPositionals: false,
    options: {
      model: { type: "string", multiple: true },
      mode: { type: "string", default: "benchmark" },
      description: { type: "string" },
      screenshot: { type: "string" },
      viewport: { type: "string", default: "1280x800" },
      "color-scheme": { type: "string", default: "light" },
      "max-iterations": { type: "string", default: String(DEFAULT_MAX_ITERATIONS) },
      "target-score": { type: "string", default: String(DEFAULT_TARGET_SCORE) },
      local: { type: "boolean", default: false },
      "no-vision": { type: "boolean", default: false },
      out: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    return {
      help: true,
      models: [],
      mode: "benchmark",
      viewport: DEFAULT_VIEWPORT,
      colorScheme: "light",
      maxIterations: DEFAULT_MAX_ITERATIONS,
      targetScore: DEFAULT_TARGET_SCORE,
      local: false,
      supportsVision: true,
    };
  }

  const models = (values.model ?? []).map((m) => m.trim()).filter((m) => m.length > 0);
  if (models.length === 0) {
    throw new Error("Missing required --model <provider:modelId> flag.");
  }

  const mode = parseMode(values.mode);
  const viewport = parseViewport(values.viewport);
  const colorScheme = parseColorScheme(values["color-scheme"]);
  const maxIterations = parseMaxIterations(values["max-iterations"]);
  const targetScore = parseTargetScore(values["target-score"]);

  const description = values.description?.trim();
  const screenshot = values.screenshot?.trim();
  if (!description && !screenshot) {
    throw new Error("Provide at least one of --description <text> or --screenshot <path>.");
  }

  const out = values.out?.trim();

  return {
    help: false,
    models,
    mode,
    ...(description ? { description } : {}),
    ...(screenshot ? { screenshot } : {}),
    viewport,
    colorScheme,
    maxIterations,
    targetScore,
    local: values.local,
    supportsVision: !values["no-vision"],
    ...(out ? { out } : {}),
  };
}

async function main(argv: string[]): Promise<void> {
  loadEnvFiles();
  const args = parseWorkflowCliArgs(argv);
  if (args.help) {
    process.stdout.write(WORKFLOW_CLI_USAGE);
    return;
  }

  const screenshotBuffer = args.screenshot ? readFileSync(resolve(args.screenshot)) : undefined;
  const outDir = args.out ? resolve(args.out) : undefined;
  const registry = createProviderRegistry();
  const grader = await createGrader({
    render: { mode: args.local ? "local" : "docker" },
  });

  const caller = createProviderCaller({
    specs: args.models,
    mode: args.mode,
    registry,
    onFallback: (spec, error) => {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[fallback] ${spec} failed: ${detail}`);
    },
  });

  const input: WorkflowInput = {
    viewport: args.viewport,
    colorScheme: args.colorScheme,
    ...(args.description ? { description: args.description } : {}),
    ...(screenshotBuffer ? { screenshot: screenshotBuffer } : {}),
    ...(outDir ? { screenshotPath: join(outDir, "best.png") } : {}),
  };

  const result = await runWorkflow(input, {
    grader,
    caller,
    maxIterations: args.maxIterations,
    targetScore: args.targetScore,
    supportsVision: args.supportsVision,
    onStep: (step) => {
      const gated = step.report.gatedBy ?? "none";
      console.log(
        `[iter ${step.iteration}/${args.maxIterations}] ${step.phase} | composite=${step.report.composite.toFixed(4)} | gatedBy=${gated} | durationMs=${step.durationMs}`,
      );
    },
  });

  if (outDir) {
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "best.tsx"), result.best.tsx, "utf8");
    if (result.best.screenshot) {
      writeFileSync(join(outDir, "best.png"), result.best.screenshot);
    }
    const trace = {
      stoppedReason: result.stoppedReason,
      totalUsage: result.totalUsage,
      totalDurationMs: result.totalDurationMs,
      bestIteration: result.best.iteration,
      steps: result.steps.map((step) => ({
        iteration: step.iteration,
        phase: step.phase,
        durationMs: step.durationMs,
        ...(step.usage ? { usage: step.usage } : {}),
        report: step.report,
      })),
    };
    writeFileSync(join(outDir, "trace.json"), `${JSON.stringify(trace, null, 2)}\n`, "utf8");
  }

  const spendSuffix =
    registry.budgetTracker.spentUsd > 0
      ? ` | paidSpendUsd=$${registry.budgetTracker.spentUsd.toFixed(6)}`
      : "";
  console.log(
    `Summary: stoppedReason=${result.stoppedReason} | bestIteration=${result.best.iteration} | bestComposite=${result.best.report.composite.toFixed(4)} | totalTokens=${result.totalUsage.totalTokens} | totalDurationMs=${result.totalDurationMs}${spendSuffix}`,
  );
}

const isMain =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
