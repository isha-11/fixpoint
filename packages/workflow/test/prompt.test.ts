import { createShadcnAdapter } from "@fixpoint/ds-adapter";
import type { GradeReport } from "@fixpoint/graders";
import { describe, expect, it } from "vitest";
import { buildGenerateMessages, buildRepairMessages, buildSystemPrompt } from "../src/prompt.js";

const FAKE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function minimalReport(): GradeReport {
  return {
    caseId: "case-1",
    datasetVersion: "test",
    graderVersion: "0.1.0",
    composite: 0.5,
    screenshotPath: "",
    weights: { visual: 0, a11y: 0.34, tokens: 0.33, components: 0.33 },
    results: [
      { grader: "compile", applicable: true, pass: true, score: 1, details: {}, durationMs: 1 },
      { grader: "render", applicable: true, pass: true, score: 1, details: {}, durationMs: 1 },
      { grader: "a11y", applicable: true, pass: true, score: 1, details: {}, durationMs: 1 },
      { grader: "visual", applicable: false, pass: true, score: null, details: {}, durationMs: 0 },
      {
        grader: "tokens",
        applicable: true,
        pass: false,
        score: 0,
        details: {
          hardcodedValues: [{ source: "class", value: "bg-[#ff0000]", kind: "color", line: 4 }],
        },
        durationMs: 1,
      },
      {
        grader: "components",
        applicable: true,
        pass: false,
        score: 0,
        details: {
          rawElements: [{ tag: "button", suggested: "Button", line: 4 }],
        },
        durationMs: 1,
      },
    ],
  };
}

describe("prompt builders", () => {
  it("buildSystemPrompt includes shadcn components, raw equivalents, and contract rules", async () => {
    const adapter = createShadcnAdapter();
    const prompt = await buildSystemPrompt(adapter);

    expect(prompt).toContain("@/components/ui/button");
    expect(prompt).toContain("Button");
    expect(prompt).toContain("`<button>` -> `Button`");
    expect(prompt).toContain("export default function");
    expect(prompt).toContain("lucide-react");
    expect(prompt).toContain("text-muted-foreground");
    expect(prompt).toContain("bg-muted");
    expect(prompt).toContain("tsx");
  });

  it("buildGenerateMessages includes image part when supportsVision is true and omits when false", () => {
    const input = {
      description: "A settings card",
      screenshot: FAKE_PNG,
      viewport: { w: 1280, h: 800 },
      colorScheme: "dark" as const,
    };

    const withVision = buildGenerateMessages(input, { supportsVision: true });
    expect(withVision).toHaveLength(1);
    const visionContent = withVision[0]?.content;
    expect(Array.isArray(visionContent)).toBe(true);
    if (Array.isArray(visionContent)) {
      const filePart = visionContent.find((p) => p.type === "file");
      expect(filePart).toBeDefined();
      if (filePart && filePart.type === "file") {
        expect(filePart.mediaType).toBe("image/png");
        expect(filePart.data).toEqual(FAKE_PNG);
      }
      expect(visionContent.some((p) => p.type === "text" && p.text.includes("1280x800"))).toBe(
        true,
      );
      expect(visionContent.some((p) => p.type === "text" && p.text.includes("dark"))).toBe(true);
    }

    const withoutVision = buildGenerateMessages(input, { supportsVision: false });
    expect(withoutVision).toHaveLength(1);
    expect(typeof withoutVision[0]?.content).toBe("string");
    expect(withoutVision[0]?.content).toContain("A settings card");
  });

  it("buildRepairMessages includes feedback and respects supportsVision & sendCandidateScreenshot", () => {
    const input = {
      description: "A settings card",
      screenshot: FAKE_PNG,
      viewport: { w: 1280, h: 800 },
    };
    const report = minimalReport();
    const previousTsx =
      'export default function X() { return <button className="bg-[#ff0000]">Hi</button>; }';

    const withBothImages = buildRepairMessages({
      input,
      previousTsx,
      report,
      candidateScreenshot: FAKE_PNG,
      iteration: 2,
      supportsVision: true,
      sendCandidateScreenshot: true,
    });
    const bothContent = withBothImages[0]?.content;
    expect(Array.isArray(bothContent)).toBe(true);
    if (Array.isArray(bothContent)) {
      const files = bothContent.filter((p) => p.type === "file");
      expect(files).toHaveLength(2);
      for (const file of files) {
        if (file.type === "file") {
          expect(file.mediaType).toBe("image/png");
          expect(file.data).toEqual(FAKE_PNG);
        }
      }
      const text = bothContent
        .filter((p) => p.type === "text")
        .map((p) => p.text)
        .join("\n");
      expect(text).toContain("replace raw <button> with Button");
      expect(text).toContain('replace hardcoded "bg-[#ff0000]"');
    }

    const withoutCandidateImage = buildRepairMessages({
      input,
      previousTsx,
      report,
      candidateScreenshot: FAKE_PNG,
      iteration: 2,
      supportsVision: true,
      sendCandidateScreenshot: false,
    });
    const targetOnlyContent = withoutCandidateImage[0]?.content;
    expect(Array.isArray(targetOnlyContent)).toBe(true);
    if (Array.isArray(targetOnlyContent)) {
      const files = targetOnlyContent.filter((p) => p.type === "file");
      expect(files).toHaveLength(1);
      const firstFile = files[0];
      if (firstFile && firstFile.type === "file") {
        expect(firstFile.mediaType).toBe("image/png");
        expect(firstFile.data).toEqual(FAKE_PNG);
      }
    }

    const noVision = buildRepairMessages({
      input,
      previousTsx,
      report,
      candidateScreenshot: FAKE_PNG,
      iteration: 2,
      supportsVision: false,
      sendCandidateScreenshot: true,
    });
    expect(typeof noVision[0]?.content).toBe("string");
    expect(noVision[0]?.content).toContain("replace raw <button> with Button");
  });
});
