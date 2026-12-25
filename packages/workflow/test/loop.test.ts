import { createGrader, type Grader } from "@fixpoint/graders";
import { beforeAll, describe, expect, it } from "vitest";
import { runWorkflow } from "../src/loop.js";
import type { GenerateCallInput, ModelCaller, WorkflowStep } from "../src/types.js";

const VIEWPORT = { w: 1280, h: 800 };

const FLAWED_TSX = [
  "```tsx",
  "export default function FlawedCard() {",
  "  return (",
  '    <main className="p-6 bg-[#ff0000]">',
  "      <h1>Welcome</h1>",
  '      <button type="button" className="px-4 py-2 text-[#ffffff]">',
  "        Continue",
  "      </button>",
  "    </main>",
  "  );",
  "}",
  "```",
].join("\n");

const CLEAN_TSX = [
  "```tsx",
  'import { Button } from "@/components/ui/button";',
  'import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";',
  "",
  "export default function CleanCard() {",
  "  return (",
  '    <main className="min-h-screen bg-background p-6 text-foreground">',
  '      <Card className="mx-auto max-w-md">',
  "        <CardHeader>",
  "          <CardTitle>Welcome</CardTitle>",
  "        </CardHeader>",
  "        <CardContent>",
  "          <Button>Continue</Button>",
  "        </CardContent>",
  "      </Card>",
  "    </main>",
  "  );",
  "}",
  "```",
].join("\n");

const BROKEN_COMPILE_TSX = [
  "```tsx",
  'import { readFileSync } from "node:fs";',
  "export default function Broken() {",
  "  const x: number = readFileSync('x', 'utf8');",
  "  return <main>{x}</main>;",
  "}",
  "```",
].join("\n");

function messageText(call: GenerateCallInput): string {
  return call.messages
    .map((m) => {
      if (typeof m.content === "string") return m.content;
      return m.content.map((p) => (p.type === "text" ? p.text : `[${p.type}]`)).join("\n");
    })
    .join("\n");
}

describe("runWorkflow", () => {
  let grader: Grader;

  beforeAll(async () => {
    grader = await createGrader({ render: { mode: "local" } });
  });

  it("repairs a flawed candidate on iteration 2, improves score, and passes exact violations in repair prompt", async () => {
    const calls: GenerateCallInput[] = [];
    const seenSteps: WorkflowStep[] = [];

    const caller: ModelCaller = async (call) => {
      calls.push(call);
      if (calls.length === 1) {
        return {
          text: FLAWED_TSX,
          usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
        };
      }
      return {
        text: CLEAN_TSX,
        usage: { inputTokens: 200, outputTokens: 80, totalTokens: 280 },
      };
    };

    const result = await runWorkflow(
      {
        caseId: "repair-test",
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        caller,
        maxIterations: 3,
        targetScore: 0.98,
        onStep: (step) => {
          seenSteps.push(step);
        },
      },
    );

    expect(calls).toHaveLength(2);
    expect(result.steps).toHaveLength(2);
    expect(seenSteps).toHaveLength(2);
    expect(result.steps[0]?.phase).toBe("generate");
    expect(result.steps[1]?.phase).toBe("repair");

    // Repair prompt must contain exact violations from iteration 1
    const repairPrompt = messageText(calls[1] as GenerateCallInput);
    expect(repairPrompt).toContain("replace raw <button> with Button");
    expect(repairPrompt).toContain('replace hardcoded "bg-[#ff0000]"');

    // Iteration 2 must improve score and be chosen as best
    expect(result.steps[1]?.report.composite).toBeGreaterThan(
      result.steps[0]?.report.composite ?? 0,
    );
    expect(result.best.iteration).toBe(2);
    expect(result.stoppedReason).toBe("target_reached");
    expect(result.totalUsage).toEqual({
      inputTokens: 300,
      outputTokens: 130,
      totalTokens: 430,
    });
  });

  it("stops early on iteration 1 when targetScore is already reached", async () => {
    let callCount = 0;
    const caller: ModelCaller = async () => {
      callCount++;
      return { text: CLEAN_TSX };
    };

    const result = await runWorkflow(
      {
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        caller,
        maxIterations: 3,
        targetScore: 0.95,
      },
    );

    expect(callCount).toBe(1);
    expect(result.steps).toHaveLength(1);
    expect(result.best.iteration).toBe(1);
    expect(result.stoppedReason).toBe("target_reached");
  });

  it("preserves the best-scoring candidate when a later repair iteration regresses", async () => {
    let callCount = 0;
    const caller: ModelCaller = async () => {
      callCount++;
      if (callCount === 1) return { text: FLAWED_TSX };
      return { text: BROKEN_COMPILE_TSX };
    };

    const result = await runWorkflow(
      {
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        caller,
        maxIterations: 2,
        targetScore: 0.99,
      },
    );

    expect(callCount).toBe(2);
    expect(result.steps).toHaveLength(2);
    expect(result.steps[0]?.report.composite).toBeGreaterThan(0);
    expect(result.steps[1]?.report.gatedBy).toBe("compile");
    expect(result.steps[1]?.report.composite).toBe(0);
    expect(result.best.iteration).toBe(1);
    expect(result.stoppedReason).toBe("max_iterations");
  });

  it("reuses a seeded first draft without generating iteration 1 again", async () => {
    const calls: GenerateCallInput[] = [];
    const caller: ModelCaller = async (call) => {
      calls.push(call);
      return { text: CLEAN_TSX, usage: { inputTokens: 2, outputTokens: 1, totalTokens: 3 } };
    };
    const seedReport = {
      caseId: "seed",
      datasetVersion: "workflow",
      graderVersion: "test",
      results: [
        {
          grader: "compile" as const,
          applicable: true,
          pass: true,
          score: 1,
          details: {},
          durationMs: 1,
        },
        {
          grader: "render" as const,
          applicable: true,
          pass: true,
          score: 1,
          details: {},
          durationMs: 1,
        },
        {
          grader: "a11y" as const,
          applicable: true,
          pass: true,
          score: 1,
          details: {},
          durationMs: 1,
        },
        {
          grader: "visual" as const,
          applicable: true,
          pass: false,
          score: 0.2,
          details: {},
          durationMs: 1,
        },
        {
          grader: "tokens" as const,
          applicable: true,
          pass: true,
          score: 1,
          details: {},
          durationMs: 1,
        },
        {
          grader: "components" as const,
          applicable: true,
          pass: true,
          score: 1,
          details: {},
          durationMs: 1,
        },
      ],
      composite: 0.5,
      screenshotPath: "",
      weights: { visual: 0.35, a11y: 0.25, tokens: 0.2, components: 0.2 },
    };
    const result = await runWorkflow(
      { description: "A welcome card with a Continue button.", viewport: VIEWPORT },
      {
        grader,
        caller,
        maxIterations: 2,
        targetScore: 0.99,
        seedStep: {
          iteration: 1,
          phase: "generate",
          rawResponse: FLAWED_TSX,
          tsx: "SEEDED_FIRST_DRAFT",
          report: seedReport,
          usage: { inputTokens: 9, outputTokens: 4, totalTokens: 13 },
          durationMs: 1,
        },
        gradeFn: async () => ({ report: { ...seedReport, composite: 0.6 } }),
      },
    );
    expect(calls).toHaveLength(1);
    expect(result.steps[0]?.tsx).toBe("SEEDED_FIRST_DRAFT");
    expect(result.totalUsage.totalTokens).toBe(16);
  });

  it("resample strategy regenerates from scratch without grader feedback", async () => {
    const calls: GenerateCallInput[] = [];
    const caller: ModelCaller = async (call) => {
      calls.push(call);
      return { text: FLAWED_TSX };
    };

    const result = await runWorkflow(
      {
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        caller,
        maxIterations: 2,
        targetScore: 0.99,
        strategy: "resample",
      },
    );

    expect(calls).toHaveLength(2);
    expect(result.steps.map((s) => s.phase)).toEqual(["generate", "generate"]);
    expect(calls[1]?.messages).toEqual(calls[0]?.messages);
    expect(messageText(calls[1] as GenerateCallInput)).not.toContain("Grader Feedback");
  });

  it("throws clear validation errors on invalid input or options", async () => {
    const noopCaller: ModelCaller = async () => ({ text: CLEAN_TSX });

    await expect(
      runWorkflow({ viewport: VIEWPORT }, { grader, caller: noopCaller }),
    ).rejects.toThrow(/description.*screenshot/i);

    await expect(
      runWorkflow({ description: "Hello", viewport: VIEWPORT }, { grader }),
    ).rejects.toThrow(/caller.*model/i);

    await expect(
      runWorkflow(
        { description: "Hello", viewport: VIEWPORT },
        { grader, caller: noopCaller, maxIterations: 0 },
      ),
    ).rejects.toThrow(/maxIterations/i);
  });
});
