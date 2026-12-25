import type { DesignSystemAdapter } from "@fixpoint/ds-adapter";
import type { GradeReport } from "@fixpoint/graders";
import type { ImagePart, ModelMessage, TextPart } from "ai";
import { formatGradeFeedback } from "./feedback.js";
import type { WorkflowInput } from "./types.js";

function formatRawSelector(key: string): string {
  const m = /^([a-z][a-z0-9]*)\[([\w-]+)=([^\]]+)\]$/.exec(key);
  if (m) return `<${m[1]} ${m[2]}="${m[3]}">`;
  return `<${key}>`;
}

/**
 * Build a concise, design-system-aware system prompt from the adapter's component catalog
 * and raw-HTML equivalents.
 */
export async function buildSystemPrompt(adapter: DesignSystemAdapter): Promise<string> {
  const [components, rawEquivalents] = await Promise.all([
    adapter.components(),
    Promise.resolve(adapter.rawEquivalents()),
  ]);

  const byImportPath = new Map<string, string[]>();
  for (const comp of components) {
    const list = byImportPath.get(comp.importPath) ?? [];
    list.push(comp.name);
    byImportPath.set(comp.importPath, list);
  }

  const componentLines = [...byImportPath.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([importPath, names]) => `- \`${importPath}\`: ${names.sort().join(", ")}`);

  const equivalentLines = Object.entries(rawEquivalents)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([raw, dsComp]) => `- \`${formatRawSelector(raw)}\` -> \`${dsComp}\``);

  return [
    `You are an expert frontend engineer implementing UI in React, TypeScript, Tailwind CSS, and ${adapter.id} (${adapter.version}).`,
    "",
    "## Candidate Contract",
    "- Output a single self-contained TSX module with a default-exported React component (`export default function ...`).",
    "- Allowed imports: `@/components/ui/*`, `@/lib/utils` (`cn`), `@/hooks/*`, `react`, `lucide-react`.",
    "- Forbidden imports: relative paths (`./`, `../`), Node built-ins (`node:*`, `fs`, `path`, etc.), `?raw` imports, `import.meta`, and external network requests.",
    "- Do not rely on remote images or network fetches; use lucide-react icons, inline SVG, or styled placeholders where needed.",
    "",
    "## Available Design System Components",
    ...componentLines,
    "",
    "## Raw HTML Equivalents to Avoid",
    "Always use the design-system component instead of these raw HTML elements:",
    ...equivalentLines,
    "",
    "## Semantic Tokens & Accessibility Rules",
    "- Use Tailwind semantic tokens: `bg-background`, `text-foreground`, `bg-card`, `text-card-foreground`, `bg-primary`, `text-primary-foreground`, `bg-secondary`, `text-secondary-foreground`, `bg-muted`, `text-muted-foreground`, `bg-accent`, `text-accent-foreground`, `bg-destructive`, `border-border`, `ring-ring`, and standard Tailwind spacing/radius scales (`p-4`, `gap-3`, `rounded-md`).",
    "- Avoid raw hex/rgb/hsl colors (e.g. `bg-[#123456]`, `#fff`), arbitrary Tailwind values (e.g. `p-[13px]`, `rounded-[7px]`), and inline `style` objects with hardcoded hex/px values.",
    "- Meet WCAG 2.2 AA accessibility: include accessible labels for inputs/icon buttons, valid heading hierarchy, landmarks (`<main>`, `<header>`, `<nav>`), and sufficient color contrast.",
    "- Avoid placing `text-muted-foreground` on `bg-muted` because it fails WCAG AA contrast.",
    "",
    "## Output Format",
    "Return a single `tsx` fenced code block containing complete, runnable TSX with no placeholders or omissions.",
  ].join("\n");
}

function pngImagePart(png: Buffer): ImagePart {
  return {
    type: "image",
    image: png,
    mediaType: "image/png",
  };
}

export function buildGenerateMessages(
  input: WorkflowInput,
  opts: { supportsVision: boolean },
): ModelMessage[] {
  const colorScheme = input.colorScheme ?? "light";
  const lines: string[] = [
    "Generate a complete React/TSX component for the requested UI.",
    `Target viewport: ${input.viewport.w}x${input.viewport.h}`,
    `Color scheme: ${colorScheme}`,
  ];

  if (input.description) {
    lines.push("", "Description:", input.description.trim());
  }

  const includeImage = Boolean(input.screenshot && opts.supportsVision);
  if (includeImage) {
    lines.push(
      "",
      "A target screenshot is attached. Faithfully reproduce its layout, hierarchy, content, and styling using the design-system components and semantic tokens.",
    );
  }

  const text = lines.join("\n");
  if (!includeImage || !input.screenshot) {
    return [{ role: "user", content: text }];
  }

  const parts: (TextPart | ImagePart)[] = [{ type: "text", text }, pngImagePart(input.screenshot)];
  return [{ role: "user", content: parts }];
}

export interface BuildRepairMessagesParams {
  input: WorkflowInput;
  previousTsx: string;
  report: GradeReport;
  candidateScreenshot?: Buffer;
  iteration: number;
  supportsVision: boolean;
  sendCandidateScreenshot: boolean;
}

export function buildRepairMessages(params: BuildRepairMessagesParams): ModelMessage[] {
  const {
    input,
    previousTsx,
    report,
    candidateScreenshot,
    iteration,
    supportsVision,
    sendCandidateScreenshot,
  } = params;

  const colorScheme = input.colorScheme ?? "light";
  const feedback = formatGradeFeedback(report);

  const lines: string[] = [
    `Repair iteration ${iteration}. Fix every issue reported by the graders below and return the complete updated TSX in a single \`tsx\` fenced code block.`,
    `Target viewport: ${input.viewport.w}x${input.viewport.h}`,
    `Color scheme: ${colorScheme}`,
  ];

  if (input.description) {
    lines.push("", "Original description:", input.description.trim());
  }

  lines.push(
    "",
    "Previous TSX:",
    "```tsx",
    previousTsx.trim(),
    "```",
    "",
    "Grader Feedback:",
    feedback,
  );

  const text = lines.join("\n");
  const includeTarget = Boolean(supportsVision && input.screenshot);
  const includeCandidate = Boolean(
    supportsVision && sendCandidateScreenshot && candidateScreenshot,
  );

  if (!includeTarget && !includeCandidate) {
    return [{ role: "user", content: text }];
  }

  const parts: (TextPart | ImagePart)[] = [{ type: "text", text }];

  if (includeTarget && input.screenshot) {
    parts.push({ type: "text", text: "Target reference screenshot:" });
    parts.push(pngImagePart(input.screenshot));
  }

  if (includeCandidate && candidateScreenshot) {
    parts.push({ type: "text", text: "Current rendered candidate screenshot:" });
    parts.push(pngImagePart(candidateScreenshot));
  }

  return [{ role: "user", content: parts }];
}
