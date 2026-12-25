import { createGrader, type Grader } from "@fixpoint/graders";
import { MockLanguageModelV3 } from "ai/test";
import { beforeAll, describe, expect, it } from "vitest";
import { type AgentToolCallRecord, runAgent } from "../src/agent.js";
import type { WorkflowStep, WorkflowTokenUsage } from "../src/types.js";

const VIEWPORT = { w: 1280, h: 800 };

const FLAWED_TSX = [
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
].join("\n");

const CLEAN_TSX = [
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
].join("\n");

function makeUsage(inputTotal: number, outputTotal: number) {
  return {
    inputTokens: {
      total: inputTotal,
      noCache: inputTotal,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: {
      total: outputTotal,
      text: outputTotal,
      reasoning: undefined,
    },
  };
}

describe("runAgent", () => {
  let grader: Grader;

  beforeAll(async () => {
    grader = await createGrader({ render: { mode: "local" } });
  });

  it("calls inspect_components and evaluate_candidate, repairs using grader feedback, and respects maxCalls", async () => {
    const seenSteps: WorkflowStep[] = [];
    const seenTools: AgentToolCallRecord[] = [];
    let reportedUsage: WorkflowTokenUsage | undefined;

    const model = new MockLanguageModelV3({
      doGenerate: [
        // Turn 1: inspect Button & Card components
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "call-1",
              toolName: "inspect_components",
              input: JSON.stringify({ names: ["Button", "Card"] }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: "tool_calls" },
          usage: makeUsage(100, 40),
          warnings: [],
        },
        // Turn 2: evaluate a flawed candidate
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "call-2",
              toolName: "evaluate_candidate",
              input: JSON.stringify({ tsx: FLAWED_TSX }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: "tool_calls" },
          usage: makeUsage(150, 80),
          warnings: [],
        },
        // Turn 3: evaluate repaired clean candidate (reaches targetScore)
        {
          content: [
            {
              type: "tool-call",
              toolCallId: "call-3",
              toolName: "evaluate_candidate",
              input: JSON.stringify({ tsx: CLEAN_TSX }),
            },
          ],
          finishReason: { unified: "tool-calls", raw: "tool_calls" },
          usage: makeUsage(200, 90),
          warnings: [],
        },
      ],
    });

    const result = await runAgent(
      {
        caseId: "agent-repair-test",
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        model,
        maxCalls: 3,
        targetScore: 0.98,
        onStep: (step) => {
          seenSteps.push(step);
        },
        onToolCall: (record) => {
          seenTools.push(record);
        },
        onUsage: (usage) => {
          reportedUsage = usage;
        },
      },
    );

    expect(result.llmCalls).toBe(3);
    expect(result.llmCalls).toBeLessThanOrEqual(3);
    expect(result.steps).toHaveLength(2);
    expect(seenSteps).toHaveLength(2);
    expect(result.toolCalls).toHaveLength(3);
    expect(seenTools).toHaveLength(3);
    expect(result.toolCalls.map((t) => t.toolName)).toEqual([
      "inspect_components",
      "evaluate_candidate",
      "evaluate_candidate",
    ]);

    // Grader feedback from step 1 should have been passed back to turn 3
    const thirdCallPrompt = JSON.stringify(model.doGenerateCalls[2]?.prompt ?? []);
    expect(thirdCallPrompt).toContain("replace raw <button> with Button");

    expect(result.steps[1]?.report.composite).toBeGreaterThan(
      result.steps[0]?.report.composite ?? 0,
    );
    expect(result.best.iteration).toBe(2);
    expect(result.stoppedReason).toBe("target_reached");
    expect(result.totalUsage).toEqual({
      inputTokens: 450,
      outputTokens: 210,
      totalTokens: 660,
    });
    expect(reportedUsage).toEqual(result.totalUsage);
  });

  it("returns the rendered candidate screenshot from evaluate_candidate unless disabled", async () => {
    const turns = () => [
      {
        content: [
          {
            type: "tool-call" as const,
            toolCallId: "call-1",
            toolName: "evaluate_candidate",
            input: JSON.stringify({ tsx: FLAWED_TSX }),
          },
        ],
        finishReason: { unified: "tool-calls" as const, raw: "tool_calls" },
        usage: makeUsage(10, 10),
        warnings: [],
      },
      {
        content: [{ type: "text" as const, text: "done" }],
        finishReason: { unified: "stop" as const, raw: "stop" },
        usage: makeUsage(10, 10),
        warnings: [],
      },
    ];
    const input = { description: "A welcome card with a Continue button.", viewport: VIEWPORT };

    const withShot = new MockLanguageModelV3({ doGenerate: turns() });
    await runAgent(input, { grader, model: withShot, maxCalls: 2, targetScore: 0.99 });
    const seen = JSON.stringify(withShot.doGenerateCalls[1]?.prompt ?? []);
    expect(seen).toContain("Current rendered candidate screenshot:");
    expect(seen).toContain("image/png");
    expect(seen).toContain("replace raw <button> with Button");

    const blind = new MockLanguageModelV3({ doGenerate: turns() });
    await runAgent(input, {
      grader,
      model: blind,
      maxCalls: 2,
      targetScore: 0.99,
      sendCandidateScreenshot: false,
    });
    const blindSeen = JSON.stringify(blind.doGenerateCalls[1]?.prompt ?? []);
    expect(blindSeen).not.toContain("image/png");
    expect(blindSeen).toContain("replace raw <button> with Button");
  });

  it("grades final TSX text as fallback when the agent never calls evaluate_candidate", async () => {
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [
          {
            type: "text",
            text: ["```tsx", CLEAN_TSX, "```"].join("\n"),
          },
        ],
        finishReason: { unified: "stop", raw: "stop" },
        usage: makeUsage(120, 75),
        warnings: [],
      },
    });

    const result = await runAgent(
      {
        description: "A welcome card with a Continue button.",
        viewport: VIEWPORT,
      },
      {
        grader,
        model,
        maxCalls: 3,
        targetScore: 0.95,
      },
    );

    expect(result.llmCalls).toBe(1);
    expect(result.toolCalls).toHaveLength(0);
    expect(result.steps).toHaveLength(1);
    expect(result.best.report.composite).toBeGreaterThanOrEqual(0.95);
    expect(result.stoppedReason).toBe("target_reached");
  });

  it("produces a valid gated fallback result if the agent outputs empty text and never calls evaluate_candidate", async () => {
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [{ type: "text", text: "" }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: makeUsage(50, 0),
        warnings: [],
      },
    });

    const result = await runAgent(
      {
        description: "A welcome card.",
        viewport: VIEWPORT,
      },
      {
        grader,
        model,
        maxCalls: 2,
      },
    );

    expect(result.steps).toHaveLength(1);
    expect(result.best.report.composite).toBe(0);
    expect(result.best.report.gatedBy).toBeDefined();
    expect(result.stoppedReason).toBe("max_iterations");
  });

  it("throws clear validation errors on invalid input or options", async () => {
    const model = new MockLanguageModelV3({
      doGenerate: {
        content: [{ type: "text", text: CLEAN_TSX }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: makeUsage(10, 10),
        warnings: [],
      },
    });

    await expect(runAgent({ viewport: VIEWPORT }, { grader, model })).rejects.toThrow(
      /description.*screenshot/i,
    );

    await expect(
      runAgent({ description: "Hello", viewport: VIEWPORT }, { grader, model, maxCalls: 0 }),
    ).rejects.toThrow(/maxCalls/i);

    await expect(
      runAgent({ description: "Hello", viewport: VIEWPORT }, { grader, model, maxCalls: 1.5 }),
    ).rejects.toThrow(/maxCalls/i);
  });
});
