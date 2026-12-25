/**
 * components grader: dsUsed / (dsUsed + raw elements that have a DS equivalent).
 * dsUsed counts JSX elements whose tag is imported from a design-system module (a catalog
 * `importPath`), including namespace imports (`<UI.Button>`). Raw elements are intrinsic tags
 * matched against `rawEquivalents()` (`tag` or `tag[attr=value]`, most specific key wins).
 * Nothing counted (0 ÷ 0) → not applicable (ADR 0007). Pass = score ≥ 0.9.
 */
import { PASS_THRESHOLDS } from "./config.js";
import type { JsxElementInfo, SourceFacts } from "./source.js";
import type { GraderResult } from "./types.js";

const MAX_LISTED = 20;

/** The DS component that should replace this intrinsic element, or null. */
export function rawEquivalentFor(
  el: JsxElementInfo,
  equivalents: Record<string, string>,
): string | null {
  if (!/^[a-z][a-z0-9]*$/.test(el.tag)) return null;
  let bare: string | null = null;
  for (const [key, component] of Object.entries(equivalents)) {
    const m = /^([a-z][a-z0-9]*)(?:\[([\w-]+)=([^\]]+)\])?$/.exec(key);
    if (!m || m[1] !== el.tag) continue;
    if (m[2] === undefined) bare = component;
    else if (el.attrs[m[2]] === m[3]) return component;
  }
  return bare;
}

export function gradeComponents(
  facts: SourceFacts,
  dsModules: ReadonlySet<string>,
  equivalents: Record<string, string>,
): GraderResult {
  const t0 = performance.now();
  const used: Record<string, number> = {};
  const raw: { tag: string; suggested: string; line: number }[] = [];
  let dsUsed = 0;

  for (const el of facts.jsx) {
    const [head, ...rest] = el.tag.split(".");
    const imp = head ? facts.importedNames.get(head) : undefined;
    const isDs =
      imp !== undefined &&
      dsModules.has(imp.specifier) &&
      (imp.namespace ? rest.length === 1 : rest.length === 0);
    if (isDs) {
      dsUsed++;
      used[el.tag] = (used[el.tag] ?? 0) + 1;
      continue;
    }
    const suggested = rawEquivalentFor(el, equivalents);
    if (suggested) raw.push({ tag: el.tag, suggested, line: el.line });
  }

  const total = dsUsed + raw.length;
  const score = total === 0 ? null : dsUsed / total;
  return {
    grader: "components",
    applicable: score !== null,
    pass: score === null ? true : score >= PASS_THRESHOLDS.components,
    score,
    details: { dsUsed, raw: raw.length, used, rawElements: raw.slice(0, MAX_LISTED) },
    durationMs: Math.round(performance.now() - t0),
  };
}
