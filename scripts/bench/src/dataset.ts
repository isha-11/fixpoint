/**
 * Dataset layout, composition targets and integrity checks for FixpointBench (A1 §4, §5 M4).
 *
 *   evals/datasets/vX.Y.Z/
 *     cases/<id>.json      BenchmarkCase
 *     refs/<id>.tsx        reference solution (synthetic only)
 *     img/<id>.png         reference screenshot (synthetic) or input screenshot (real)
 *     manifest.json        { version, createdAt, seed, heldout: [ids], smokeDev: [ids], files: { path: sha256 } }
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
  split: { dev: 40, heldout: 80 },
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
  /** PRNG seed used to generate the dev/heldout split. */
  seed: z.number().int().optional(),
  /** Heldout case ids (A1 §7: the A2 runner refuses them unless `--final`). */
  heldout: z.array(z.string()).optional(),
  /** Fixed 8-case dev smoke set (1 per category) for `--smoke`. */
  smokeDev: z.array(z.string()).optional(),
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

export interface StratifiedHeldoutOptions {
  /** Case IDs that should remain in `dev` (for real cases, pins the entire app group). */
  pinnedDevIds?: ReadonlySet<string>;
}

/** Shuffle an array in-place using Fisher-Yates and the provided PRNG. */
function shuffleInPlace<T>(arr: T[], rand: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
  }
}

/**
 * Group-aware real heldout selection: all screens sharing `license.sourceUrl` stay on the same
 * side of the split. Groups containing any pinned dev case stay in `dev`. Among the remaining
 * groups, picks a deterministically seeded subset whose total case count is closest to
 * `targetQuota` while leaving a valid synthetic quota (`0 <= totalHeldout - realCount <= synCount`).
 */
function selectRealHeldoutGroups(
  realCases: readonly BenchmarkCase[],
  targetQuota: number,
  totalHeldout: number,
  synCount: number,
  pinnedDevIds: ReadonlySet<string>,
  rand: () => number,
): string[] {
  const byApp = new Map<string, BenchmarkCase[]>();
  for (const c of realCases) {
    const appKey = c.license.sourceUrl ?? c.id;
    const bucket = byApp.get(appKey);
    if (bucket) bucket.push(c);
    else byApp.set(appKey, [c]);
  }

  const freeGroups: BenchmarkCase[][] = [];
  for (const appKey of [...byApp.keys()].sort()) {
    const group = byApp.get(appKey) ?? [];
    if (group.some((c) => pinnedDevIds.has(c.id))) continue;
    freeGroups.push(group);
  }

  shuffleInPlace(freeGroups, rand);

  const maxSum = freeGroups.reduce((s, g) => s + g.length, 0);
  // dp[s] = index in freeGroups of the group used to first reach sum s (-2 for s=0, -1 unreachable)
  const dp = new Int32Array(maxSum + 1).fill(-1);
  dp[0] = -2;
  for (let i = 0; i < freeGroups.length; i++) {
    const w = (freeGroups[i] as BenchmarkCase[]).length;
    for (let s = maxSum; s >= w; s--) {
      if (dp[s] === -1 && dp[s - w] !== -1) {
        dp[s] = i;
      }
    }
  }

  let bestSum = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let s = 0; s <= maxSum; s++) {
    if (dp[s] === -1) continue;
    const synNeeded = totalHeldout - s;
    if (synNeeded < 0 || synNeeded > synCount) continue;
    const dist = Math.abs(s - targetQuota);
    if (dist < bestDist) {
      bestDist = dist;
      bestSum = s;
    }
  }

  if (bestSum < 0) {
    throw new Error(
      `Cannot satisfy heldout=${totalHeldout} with pinned real dev cases (max unpinned real=${maxSum}, synthetic=${synCount}).`,
    );
  }

  const chosenIds: string[] = [];
  let rem = bestSum;
  while (rem > 0) {
    const idx = dp[rem] as number;
    const group = freeGroups[idx] as BenchmarkCase[];
    for (const c of group) chosenIds.push(c.id);
    rem -= group.length;
  }
  return chosenIds;
}

/**
 * Stratified split:
 * - Splits synthetic and real quotas proportionally using largest-remainder.
 * - For real cases, groups by app (`license.sourceUrl ?? id`) so screens from the same app never
 *   leak across dev and heldout; pinned dev apps stay in dev.
 * - For synthetic cases, stratifies by `source:category:viewport` with largest-remainder quotas
 *   and a seeded shuffle, keeping pinned dev cases in dev when quota allows.
 * Returns the heldout ids, sorted, of exact length `heldout`.
 */
export function stratifiedHeldout(
  cases: BenchmarkCase[],
  heldout: number,
  seed: number,
  opts?: StratifiedHeldoutOptions,
): string[] {
  if (heldout < 0 || heldout > cases.length) {
    throw new Error(`heldout ${heldout} out of range for ${cases.length} cases`);
  }
  if (heldout === 0 || cases.length === 0) return [];

  const sorted = [...cases].sort((a, b) => a.id.localeCompare(b.id));
  const synCases = sorted.filter((c) => c.source === "synthetic");
  const realCases = sorted.filter((c) => c.source === "real");
  const pinnedDevIds = opts?.pinnedDevIds ?? new Set<string>();
  const rand = mulberry32(seed);

  // Proportional synthetic vs real quotas via largest-remainder.
  const synExact = (synCases.length * heldout) / sorted.length;
  const realExact = (realCases.length * heldout) / sorted.length;
  let realQuota = Math.floor(realExact);
  const leftSource = heldout - Math.floor(synExact) - realQuota;
  if (leftSource > 0 && realExact - realQuota > synExact - Math.floor(synExact)) {
    realQuota += leftSource;
  }

  // 1. Real cases: group-aware split by app (`license.sourceUrl ?? id`).
  const realHeldoutIds =
    realCases.length > 0
      ? selectRealHeldoutGroups(realCases, realQuota, heldout, synCases.length, pinnedDevIds, rand)
      : [];

  // 2. Synthetic cases: stratified by category × viewport with largest-remainder quotas.
  const synQuota = heldout - realHeldoutIds.length;
  const synHeldoutIds: string[] = [];
  if (synQuota > 0 && synCases.length > 0) {
    const groups = new Map<string, BenchmarkCase[]>();
    for (const c of synCases) {
      const k = stratum(c);
      const bucket = groups.get(k);
      if (bucket) bucket.push(c);
      else groups.set(k, [c]);
    }
    const keys = [...groups.keys()].sort();
    const quota = keys.map((k) => {
      const exact = ((groups.get(k)?.length ?? 0) * synQuota) / synCases.length;
      return { k, n: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    let left = synQuota - quota.reduce((s, q) => s + q.n, 0);
    for (const q of [...quota].sort((a, b) => b.rem - a.rem || a.k.localeCompare(b.k))) {
      if (left-- <= 0) break;
      q.n++;
    }
    for (const { k, n } of quota) {
      const members = groups.get(k) ?? [];
      const freeMembers = members.filter((c) => !pinnedDevIds.has(c.id));
      const pinnedMembers = members.filter((c) => pinnedDevIds.has(c.id));
      shuffleInPlace(freeMembers, rand);
      shuffleInPlace(pinnedMembers, rand);
      const ordered = [...freeMembers, ...pinnedMembers];
      synHeldoutIds.push(...ordered.slice(0, n).map((c) => c.id));
    }
  }

  return [...realHeldoutIds, ...synHeldoutIds].sort();
}

/**
 * Selects a fixed dev smoke set: 1 dev case per category in `CATEGORIES`, preferring a `real` dev
 * case when a category has one, otherwise the first sorted `dev` case in that category.
 * Returns case IDs sorted lexicographically.
 */
export function selectSmokeDev(
  cases: readonly BenchmarkCase[],
  heldout: ReadonlySet<string>,
): string[] {
  const devCases = cases.filter((c) => !heldout.has(c.id));
  const picked: string[] = [];
  for (const cat of CATEGORIES) {
    const inCat = devCases
      .filter((c) => c.category === cat)
      .sort((a, b) => a.id.localeCompare(b.id));
    const preferred = inCat.find((c) => c.source === "real") ?? inCat[0];
    if (preferred) picked.push(preferred.id);
  }
  return picked.sort();
}

/** Reads `manifest.json` from `datasetDir` and returns its `smokeDev` case IDs. */
export function loadSmokeDevIds(datasetDir: string): string[] {
  const manifestPath = join(datasetDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    throw new Error(
      `Cannot use --smoke: manifest.json not found in ${datasetDir}. Run "pnpm bench:freeze" first.`,
    );
  }
  const manifest = ManifestSchema.parse(JSON.parse(readFileSync(manifestPath, "utf8")));
  if (!manifest.smokeDev || manifest.smokeDev.length === 0) {
    throw new Error(
      `Cannot use --smoke: manifest.json in ${datasetDir} has no smokeDev case IDs. Re-run "pnpm bench:freeze".`,
    );
  }
  return manifest.smokeDev;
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
