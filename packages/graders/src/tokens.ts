/**
 * tokens grader: tokenized / (tokenized + hardcoded) over the styling values in className strings
 * (`className`, `cn`/`clsx`/`cva` arguments) and literal `style` values. Each value is judged by
 * the adapter's `isTokenValue`. Nothing counted (0 ÷ 0) → not applicable (ADR 0007).
 * Pass = score ≥ 0.9.
 */
import type { DesignSystemAdapter, TokenValueKind } from "@fixpoint/ds-adapter";
import { PASS_THRESHOLDS } from "./config.js";
import type { SourceFacts } from "./source.js";
import { classifyClass, classifyStyle } from "./tailwind.js";
import type { GraderResult } from "./types.js";

const MAX_LISTED = 20;

export interface HardcodedValue {
  source: "class" | "style";
  value: string;
  kind: TokenValueKind;
  line: number;
}

export function gradeTokens(facts: SourceFacts, adapter: DesignSystemAdapter): GraderResult {
  const t0 = performance.now();
  let tokenized = 0;
  const hardcoded: HardcodedValue[] = [];
  const byKind: Partial<Record<TokenValueKind, { tokenized: number; hardcoded: number }>> = {};
  const count = (kind: TokenValueKind, ok: boolean) => {
    const k = byKind[kind] ?? { tokenized: 0, hardcoded: 0 };
    byKind[kind] = k;
    if (ok) k.tokenized++;
    else k.hardcoded++;
  };

  for (const s of facts.classStrings) {
    for (const cls of s.text.split(/\s+/)) {
      if (!cls) continue;
      const v = classifyClass(cls);
      if (!v) continue;
      const ok = adapter.isTokenValue(v);
      count(v.kind, ok);
      if (ok) tokenized++;
      else hardcoded.push({ source: "class", value: cls, kind: v.kind, line: s.line });
    }
  }
  for (const s of facts.styleValues) {
    const v = classifyStyle(s.property, s.value);
    if (!v) continue;
    const ok = adapter.isTokenValue(v);
    count(v.kind, ok);
    if (ok) tokenized++;
    else
      hardcoded.push({
        source: "style",
        value: `${s.property}: ${s.value}`,
        kind: v.kind,
        line: s.line,
      });
  }

  const total = tokenized + hardcoded.length;
  const score = total === 0 ? null : tokenized / total;
  return {
    grader: "tokens",
    applicable: score !== null,
    pass: score === null ? true : score >= PASS_THRESHOLDS.tokens,
    score,
    details: {
      tokenized,
      hardcoded: hardcoded.length,
      byKind,
      hardcodedValues: hardcoded.slice(0, MAX_LISTED),
    },
    durationMs: Math.round(performance.now() - t0),
  };
}
