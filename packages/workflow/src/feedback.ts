import type { GradeReport, GraderId, GraderResult } from "@fixpoint/graders";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

function getGrader(report: GradeReport, id: GraderId): GraderResult | undefined {
  return report.results.find((r) => r.grader === id);
}

function formatCompile(result: GraderResult): string[] {
  if (result.pass) return [];
  const lines: string[] = ["## Compile (FAILED — blocking)"];
  const d = result.details;

  const disallowed = [...asArray(d.disallowedImports), ...asArray(d.disallowed)];
  for (const item of disallowed) {
    if (!isRecord(item)) continue;
    const specifier = asString(item.specifier) ?? "<unknown>";
    const kind = asString(item.kind) ?? "import";
    const line = asNumber(item.line);
    const loc = line !== undefined ? `Line ${line}: ` : "";
    lines.push(
      `- ${loc}disallowed ${kind} "${specifier}" (remove or replace with an allowed import)`,
    );
  }

  for (const item of asArray(d.diagnostics)) {
    if (!isRecord(item)) continue;
    const line = asNumber(item.line);
    const col = asNumber(item.column);
    const code = asString(item.code) ?? "TS";
    const message = asString(item.message) ?? "TypeScript error";
    const loc = line !== undefined ? `Line ${line}${col !== undefined ? `:${col}` : ""}` : "Error";
    lines.push(`- ${loc} [${code}]: ${message}`);
  }

  const err = asString(d.error);
  if (err) {
    lines.push(`- Compiler error: ${err}`);
  }

  if (lines.length === 1) {
    lines.push("- Compilation failed; fix TypeScript and import errors.");
  }
  return lines;
}

function formatRender(result: GraderResult): string[] {
  if (result.pass) return [];
  const lines: string[] = ["## Render (FAILED — blocking)"];
  const d = result.details;

  const err = asString(d.error);
  if (err) {
    lines.push(`- Render error: ${err}`);
  }

  for (const b of asArray(d.buildErrors)) {
    const msg = asString(b);
    if (msg) lines.push(`- Build error: ${msg}`);
  }

  for (const pe of asArray(d.pageErrors)) {
    if (!isRecord(pe)) continue;
    const msg = asString(pe.message);
    if (msg) lines.push(`- Runtime page error: ${msg}`);
  }

  for (const ce of asArray(d.consoleErrors)) {
    if (!isRecord(ce)) continue;
    const text = asString(ce.text);
    if (text) lines.push(`- Console error: ${text}`);
  }

  if (d.mounted === false && lines.length === 1) {
    lines.push("- Component did not mount cleanly. Ensure there is a valid default export.");
  }

  if (lines.length === 1) {
    lines.push("- Component failed to render cleanly.");
  }
  return lines;
}

function formatA11y(result: GraderResult): string[] {
  if (!result.applicable) return [];
  const d = result.details;
  const violations = asArray(d.violations);
  const err = asString(d.error);

  if (result.pass && violations.length === 0 && !err) return [];

  const scoreStr = result.score !== null ? result.score.toFixed(2) : "n/a";
  const lines: string[] = [`## Accessibility (score: ${scoreStr})`];

  if (err) {
    lines.push(`- Axe probe error: ${err}`);
  }

  for (const v of violations) {
    if (!isRecord(v)) continue;
    const id = asString(v.id) ?? "rule";
    const impact = asString(v.impact) ?? "minor";
    const help = asString(v.help) ?? "Fix accessibility violation";
    const targets = asArray(v.targets)
      .map((t) => asString(t))
      .filter((t): t is string => t !== undefined)
      .slice(0, 3);
    const targetSuffix = targets.length > 0 ? ` (targets: ${targets.join(", ")})` : "";
    lines.push(`- [${impact}] ${id}: ${help}${targetSuffix}`);
  }

  return lines;
}

function formatComponents(result: GraderResult): string[] {
  if (!result.applicable) return [];
  const rawElements = asArray(result.details.rawElements);
  if (rawElements.length === 0) return [];

  const scoreStr = result.score !== null ? result.score.toFixed(2) : "n/a";
  const lines: string[] = [`## Design System Components (score: ${scoreStr})`];

  for (const el of rawElements) {
    if (!isRecord(el)) continue;
    const tag = asString(el.tag) ?? "element";
    const suggested = asString(el.suggested) ?? "DS component";
    const line = asNumber(el.line);
    const loc = line !== undefined ? `Line ${line}: ` : "";
    lines.push(`- ${loc}replace raw <${tag}> with ${suggested}`);
  }

  return lines;
}

function formatTokens(result: GraderResult): string[] {
  if (!result.applicable) return [];
  const hardcodedValues = asArray(result.details.hardcodedValues);
  if (hardcodedValues.length === 0) return [];

  const scoreStr = result.score !== null ? result.score.toFixed(2) : "n/a";
  const lines: string[] = [`## Design System Tokens (score: ${scoreStr})`];

  for (const hv of hardcodedValues) {
    if (!isRecord(hv)) continue;
    const source = asString(hv.source) ?? "class";
    const value = asString(hv.value) ?? "";
    const kind = asString(hv.kind) ?? "value";
    const line = asNumber(hv.line);
    const loc = line !== undefined ? `Line ${line} ` : "";
    lines.push(`- ${loc}(${source}, ${kind}): replace hardcoded "${value}" with a semantic token`);
  }

  return lines;
}

function formatVisual(result: GraderResult): string[] {
  if (!result.applicable) return [];
  const d = result.details;
  const ssim = asNumber(d.ssim) ?? result.score;
  const reason = asString(d.reason);
  const sizeMismatch = isRecord(d.sizeMismatch) ? d.sizeMismatch : undefined;

  const lines: string[] = [];
  const scoreStr = ssim !== null && ssim !== undefined ? ssim.toFixed(3) : "n/a";
  lines.push(
    `## Visual Similarity (SSIM: ${scoreStr}${result.pass ? ", pass" : ", below target"})`,
  );

  if (reason) {
    lines.push(`- ${reason}`);
  }

  if (sizeMismatch && isRecord(sizeMismatch.candidate)) {
    const cw = asNumber(sizeMismatch.candidate.w);
    const ch = asNumber(sizeMismatch.candidate.h);
    const expected = isRecord(d.size) ? d.size : undefined;
    const ew = expected ? asNumber(expected.w) : undefined;
    const eh = expected ? asNumber(expected.h) : undefined;
    if (cw !== undefined && ch !== undefined && ew !== undefined && eh !== undefined) {
      lines.push(`- Size mismatch: rendered ${cw}x${ch} vs target ${ew}x${eh}.`);
    } else if (cw !== undefined && ch !== undefined) {
      lines.push(`- Size mismatch: rendered ${cw}x${ch}.`);
    }
  }

  if (!result.pass && !reason) {
    lines.push(
      "- Compare against the target screenshot and align layout structure, spacing, typography, and component hierarchy.",
    );
  }

  return lines;
}

/**
 * Format a `GradeReport` into a prioritized, concise, actionable repair checklist for the LLM.
 */
export function formatGradeFeedback(report: GradeReport): string {
  const sections: string[] = [];

  const headerLines = [`Composite score: ${report.composite.toFixed(3)}`];
  if (report.gatedBy === "compile") {
    headerLines.push(
      "Gated by: compile (composite is 0 until all TypeScript and import errors are fixed).",
    );
  } else if (report.gatedBy === "render") {
    headerLines.push(
      "Gated by: render (composite is 0 until the component mounts with zero runtime/console errors).",
    );
  } else if (report.gatedBy === "content") {
    headerLines.push(
      "Gated by: content (composite is 0 because the rendered page had no visible text and no interactive elements — render complete, visible UI content).",
    );
  }
  sections.push(headerLines.join("\n"));

  const compile = getGrader(report, "compile");
  if (compile) {
    const block = formatCompile(compile);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  const render = getGrader(report, "render");
  if (render) {
    const block = formatRender(render);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  const a11y = getGrader(report, "a11y");
  if (a11y) {
    const block = formatA11y(a11y);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  const components = getGrader(report, "components");
  if (components) {
    const block = formatComponents(components);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  const tokens = getGrader(report, "tokens");
  if (tokens) {
    const block = formatTokens(tokens);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  const visual = getGrader(report, "visual");
  if (visual) {
    const block = formatVisual(visual);
    if (block.length > 0) sections.push(block.join("\n"));
  }

  if (sections.length === 1) {
    sections.push("All graders passed with no issues.");
  }

  return sections.join("\n\n");
}
