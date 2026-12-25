/**
 * Dataset layout, composition targets and integrity checks for FixpointBench (A1 §4, §5 M4).
 *
 *   evals/datasets/vX.Y.Z/
 *     cases/<id>.json      BenchmarkCase
 *     refs/<id>.tsx        reference solution (synthetic only)
 *     img/<id>.png         reference screenshot (synthetic) or input screenshot (real)
 *     manifest.json        { version, createdAt, heldout: [ids], files: { path: sha256 } }
 *     render-refs.report.docker.json   evidence from `bench:render-refs` (not hashed)
 *
 * Pure functions here; the CLIs (`new-case`, `render-refs`, `check-dataset`, `freeze`) do the I/O.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type BenchmarkCase, BenchmarkCaseSchema } from "@fixpoint/graders";
import { z } from "zod";

export type Category = BenchmarkCase["category"];
export const CATEGORIES: readonly Category[] = [
  "form",
  "data",
  "navigation",
  "marketing",
  "dashboard",
  "feedback",
  "layout",
  "dark",
];

/** A1 §5 M4: dataset v0.1.0 composition. */
export const TARGETS = {
  synthetic: {
    form: 15,
    data: 15,
    navigation: 10,
    marketing: 15,
    dashboard: 15,
    feedback: 10,
    layout: 10,
    dark: 10,
  } satisfies Record<Category, number>,
  real: 20,
  /** Synthetic cases at the mobile viewport (the rest use the desktop one). */
  mobile: 20,
  split: { dev: 80, heldout: 40 },
} as const;

export const DESKTOP_VIEWPORT = { w: 1280, h: 800 } as const;
export const MOBILE_VIEWPORT = { w: 390, h: 844 } as const;
/** Composite every reference must reach on its own screenshot (A1 DoD). */
export const REFERENCE_BAR = 0.95;
/** Renders per reference in `bench:render-refs`; any pixel diff fails (A1 §5 M4). */
export const DETERMINISM_RENDERS = 5;

export const DRAFTED_BY = /^drafted-by:[\w.:/-]+$/;

export const ManifestSchema = z.object({
  version: z.string().min(1),
  createdAt: z.string().min(1),
  /** Heldout case ids (A1 §7: the A2 runner refuses them unless `--final`). */
  heldout: z.array(z.string()).optional(),
  files: z.record(z.string(), z.string().regex(/^[0-9a-f]{64}$/)),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const sha256 = (buf: Buffer | string) => createHash("sha256").update(buf).digest("hex");

/** Every hashed file of a dataset (cases, refs, images), repo-style forward-slash paths. */
export function datasetFiles(dir: string): string[] {
  const out: string[] = [];
  for (const sub of ["cases", "refs", "img"]) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).sort()) out.push(`${sub}/${f}`);
  }
  return out;
}

export function hashFiles(dir: string): Record<string, string> {
  return Object.fromEntries(
    datasetFiles(dir).map((p) => [p, sha256(readFileSync(join(dir, p)))] as const),
  );
}

export interface LoadedCases {
  cases: BenchmarkCase[];
  problems: string[];
}

/** Parse every `cases/*.json`; schema errors become problems, not exceptions. */
export function loadCases(dir: string): LoadedCases {
  const cases: BenchmarkCase[] = [];
  const problems: string[] = [];
  const d = join(dir, "cases");
  if (!existsSync(d)) return { cases, problems: ["no cases/ folder"] };
  for (const f of readdirSync(d).sort()) {
    if (!f.endsWith(".json")) {
      problems.push(`cases/${f}: not a .json file`);
      continue;
    }
    try {
      const parsed = BenchmarkCaseSchema.safeParse(JSON.parse(readFileSync(join(d, f), "utf8")));
      if (!parsed.success) {
        problems.push(
          `cases/${f}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
        );
        continue;
      }
      if (`${parsed.data.id}.json` !== f) problems.push(`cases/${f}: id is ${parsed.data.id}`);
      cases.push(parsed.data);
    } catch (err) {
      problems.push(`cases/${f}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { cases, problems };
}

export function nextId(cases: BenchmarkCase[], source: "synthetic" | "real"): string {
  const prefix = source === "synthetic" ? "syn" : "real";
  const nums = cases
    .filter((c) => c.source === source)
    .map((c) => Number(c.id.slice(prefix.length + 1)));
  const n = nums.length ? Math.max(...nums) + 1 : 1;
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

export const isMobile = (c: BenchmarkCase) =>
  c.input.viewport.w === MOBILE_VIEWPORT.w && c.input.viewport.h === MOBILE_VIEWPORT.h;

/**
 * Descriptions are 1–3 sentences of plain English that never leak code (A1 §5 M4).
 * Returns the problems found (empty when the description is fine).
 */
export function lintDescription(text: string | undefined): string[] {
  if (!text?.trim()) return ["missing description"];
  const problems: string[] = [];
  const sentences = text
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/)
    .filter((s) => s.trim());
  if (sentences.length > 3) problems.push(`${sentences.length} sentences (max 3)`);
  const leaks: [RegExp, string][] = [
    [/<\/?[A-Za-z][\w.]*[\s/>]/, "JSX/HTML tag"],
    [/\bclassName\b|\bclass=/, "class attribute"],
    [
      /@\/|\bimport\s+(?:[\w*{][^.]*\bfrom\s+["']|["'])|\bexport\s+(?:default|const|function)\b|=>|\bconst\s+\w+\s*=|\bfunction\s+\w+\s*\(/,
      "code keyword",
    ],
    [/[{}`]/, "code punctuation"],
    [/\b(?:bg|text|p[xytrbl]?|m[xytrbl]?|gap|grid-cols|rounded|w|h)-[\w[\]/.]+/, "utility class"],
    [/#[0-9a-fA-F]{3,8}\b/, "hex colour"],
    [/\b\d+(?:\.\d+)?(?:px|rem)\b/, "CSS length"],
  ];
  for (const [re, what] of leaks) if (re.test(text)) problems.push(`leaks code (${what})`);
  return problems;
}

/** Deterministic PRNG (mulberry32) for the stratified split. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const stratum = (c: BenchmarkCase) =>
  `${c.source}:${c.category}:${isMobile(c) ? "mobile" : "desktop"}`;

/**
 * Stratified split: each stratum (source × category × viewport) gets its share of heldout cases
 * by largest remainder, so the total is exactly `heldout`; members are chosen by a seeded shuffle.
 * Returns the heldout ids, sorted.
 */
export function stratifiedHeldout(cases: BenchmarkCase[], heldout: number, seed: number): string[] {
  if (heldout > cases.length) throw new Error(`heldout ${heldout} > ${cases.length} cases`);
  const groups = new Map<string, BenchmarkCase[]>();
  for (const c of [...cases].sort((a, b) => a.id.localeCompare(b.id))) {
    const k = stratum(c);
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const keys = [...groups.keys()].sort();
  const quota = keys.map((k) => {
    const exact = ((groups.get(k)?.length ?? 0) * heldout) / cases.length;
    return { k, n: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let left = heldout - quota.reduce((s, q) => s + q.n, 0);
  for (const q of [...quota].sort((a, b) => b.rem - a.rem || a.k.localeCompare(b.k))) {
    if (left-- <= 0) break;
    q.n++;
  }
  const rand = mulberry32(seed);
  const out: string[] = [];
  for (const { k, n } of quota) {
    const members = [...(groups.get(k) ?? [])];
    for (let i = members.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [members[i], members[j]] = [members[j] as BenchmarkCase, members[i] as BenchmarkCase];
    }
    out.push(...members.slice(0, n).map((c) => c.id));
  }
  return out.sort();
}

/** Stable JSON for case files: two-space indent, trailing newline. */
export const caseJson = (c: BenchmarkCase) => `${JSON.stringify(c, null, 2)}\n`;

export const RefsReportSchema = z.object({
  command: z.literal("bench:render-refs"),
  mode: z.enum(["docker", "local"]),
  date: z.string(),
  datasetVersion: z.string(),
  graderVersion: z.string(),
  renders: z.number().int(),
  cases: z.array(
    z.object({
      id: z.string(),
      /** sha256 of the reference TSX that was rendered (stale-report detection). */
      tsxSha256: z.string(),
      viewport: z.object({ w: z.number(), h: z.number() }),
      colorScheme: z.enum(["light", "dark"]),
      ok: z.boolean(),
      error: z.string().optional(),
      /** Largest pixel diff between render 1 and renders 2..N. */
      maxPixelDiff: z.number().optional(),
      composite: z.number().optional(),
      gatedBy: z.string().optional(),
      scores: z.record(z.string(), z.number().nullable()).optional(),
      a11yViolations: z.array(z.string()).optional(),
      hardcoded: z.array(z.string()).optional(),
      /** Lowest content row in a tall render; above `viewport.h` → content below the fold. */
      contentBottom: z.number().optional(),
    }),
  ),
});
export type RefsReport = z.infer<typeof RefsReportSchema>;
