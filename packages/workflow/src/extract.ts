const PREFERRED_LANGS = new Set(["", "tsx", "ts", "jsx", "typescript", "javascript"]);
const FENCE_RE = /```([a-zA-Z0-9_-]*)[ \t]*\r?\n([\s\S]*?)```/g;
const CODE_START_RE =
  /^(?:"use client"|'use client'|import\s|export\s|\/\/|\/\*|const\s|let\s|var\s|function\s|type\s|interface\s|<)/;
const MODULE_LINE_RE = /^(?:"use client"|'use client'|import\s|export\s+default\b|export\s+)/;

interface FencedBlock {
  lang: string;
  content: string;
}

/**
 * Extract candidate TSX source from a raw LLM response.
 *
 * - Prefers fenced code blocks with `tsx`, `ts`, `jsx`, `typescript`, `javascript`, or no language tag.
 * - When multiple blocks exist, prefers the one containing `export default`, breaking ties by length.
 * - When no fenced block exists, strips obvious leading prose before the first module statement
 *   (if the response does not already start with code) and returns trimmed text.
 */
export function extractTsx(raw: string): string {
  const blocks: FencedBlock[] = [];
  for (const match of raw.matchAll(FENCE_RE)) {
    const lang = (match[1] ?? "").trim().toLowerCase();
    const content = (match[2] ?? "").trim();
    if (content.length > 0) {
      blocks.push({ lang, content });
    }
  }

  if (blocks.length > 0) {
    const preferred = blocks.filter((b) => PREFERRED_LANGS.has(b.lang));
    const pool = preferred.length > 0 ? preferred : blocks;
    const withDefault = pool.filter((b) => /\bexport\s+default\b/.test(b.content));
    const candidates = withDefault.length > 0 ? withDefault : pool;
    const best = candidates.reduce((a, b) => (b.content.length > a.content.length ? b : a));
    return best.content;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0 || CODE_START_RE.test(trimmed)) {
    return trimmed;
  }

  const lines = trimmed.split(/\r?\n/);
  const firstCodeLine = lines.findIndex((line) => MODULE_LINE_RE.test(line.trimStart()));
  if (firstCodeLine > 0) {
    return lines.slice(firstCodeLine).join("\n").trim();
  }

  return trimmed;
}
