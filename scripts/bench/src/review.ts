/**
 * pnpm bench:review --run <results dir> [--out <file.html>] [--dataset <version|dir>]
 * pnpm bench:review --run <results dir> --ratings <ratings.json>
 *
 * Human-alignment check for the visual metric. The first form writes a self-contained HTML sheet
 * that shows every rendered candidate of a `bench:run` next to its target, in a shuffled order with
 * scores hidden, and lets a reviewer rate each 1-5 and download the ratings. The second form
 * reports Spearman rank correlation between those ratings and (a) the visual score recorded in the
 * trace when the run happened and (b) the current visual grader re-run on the same PNGs.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { GRADER_VERSION, gradeVisual } from "@fixpoint/graders";
import { loadCase, repoRelative, resolveDatasetDir, userPath } from "./paths.js";

export interface ReviewItem {
  /** `<caseId>/<iteration>`: the key ratings are stored under. */
  key: string;
  caseId: string;
  iteration: number;
  candidatePng: Buffer;
  referencePng: Buffer;
  description?: string;
  traceVisual: number | null;
  traceGraderVersion: string;
  composite: number;
}

interface TraceStep {
  iteration: number;
  screenshotFile?: string;
  report: {
    graderVersion: string;
    composite: number;
    results: { grader: string; score: number | null }[];
  };
}

export function loadReviewItems(runDir: string, datasetDir: string): ReviewItem[] {
  const casesDir = join(runDir, "cases");
  if (!existsSync(casesDir)) throw new Error(`no cases/ under ${runDir}; pass a bench:run output`);
  const items: ReviewItem[] = [];
  for (const caseId of readdirSync(casesDir).sort()) {
    const tracePath = join(casesDir, caseId, "trace.json");
    if (!existsSync(tracePath)) continue;
    const trace = JSON.parse(readFileSync(tracePath, "utf8")) as { steps: TraceStep[] };
    const loaded = loadCase(datasetDir, caseId);
    const referencePng = loaded.referencePng;
    if (!referencePng) continue;
    for (const step of trace.steps) {
      if (!step.screenshotFile) continue;
      const visual = step.report.results.find((r) => r.grader === "visual");
      items.push({
        key: `${caseId}/${step.iteration}`,
        caseId,
        iteration: step.iteration,
        candidatePng: readFileSync(join(casesDir, caseId, step.screenshotFile)),
        referencePng,
        ...(loaded.case.input.description ? { description: loaded.case.input.description } : {}),
        traceVisual: visual?.score ?? null,
        traceGraderVersion: step.report.graderVersion,
        composite: step.report.composite,
      });
    }
  }
  return items;
}

/** Deterministic Fisher-Yates (mulberry32) so a sheet can be regenerated in the same order. */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function ranks(values: readonly number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
  const r = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]?.[0] === order[i]?.[0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[order[k]?.[1] as number] = avg;
    i = j + 1;
  }
  return r;
}

/** Spearman rank correlation with average ranks for ties; `null` when undefined (n < 3 or no variance). */
export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  const rx = ranks(xs);
  const ry = ranks(ys);
  const n = rx.length;
  const mx = rx.reduce((s, v) => s + v, 0) / n;
  const my = ry.reduce((s, v) => s + v, 0) / n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (rx[i] ?? 0) - mx;
    const dy = (ry[i] ?? 0) - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  if (vx === 0 || vy === 0) return null;
  return cov / Math.sqrt(vx * vy);
}

function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderReviewHtml(items: readonly ReviewItem[], title: string): string {
  const cards = items
    .map((item, i) => {
      const img = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;
      const buttons = [1, 2, 3, 4, 5]
        .map((v) => `<button type="button" data-key="${item.key}" data-v="${v}">${v}</button>`)
        .join("");
      return `<section class="item" data-key="${item.key}">
  <h2>#${i + 1}</h2>
  ${item.description ? `<p class="desc">${escapeHtml(item.description)}</p>` : ""}
  <div class="pair">
    <figure><figcaption>Target</figcaption><img src="${img(item.referencePng)}" alt="target screenshot"></figure>
    <figure><figcaption>Candidate</figcaption><img src="${img(item.candidatePng)}" alt="candidate screenshot"></figure>
  </div>
  <div class="rate">How close is the candidate to the target? ${buttons}</div>
  <p class="score" hidden>${escapeHtml(item.key)} | visual at run time ${item.traceVisual?.toFixed(3) ?? "n/a"} | composite ${item.composite.toFixed(3)}</p>
</section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 24px; color: #18181b; }
  header { position: sticky; top: 0; background: #fff; padding: 8px 0; border-bottom: 1px solid #e4e4e7; z-index: 1; }
  .item { border-bottom: 1px solid #e4e4e7; padding: 16px 0; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  figure { margin: 0; } img { width: 100%; border: 1px solid #d4d4d8; }
  .rate button { margin-left: 4px; min-width: 32px; padding: 4px 8px; }
  .rate button.on { background: #18181b; color: #fff; }
  .desc { color: #52525b; }
</style>
</head>
<body>
<header>
  <strong>${escapeHtml(title)}</strong> | rate 1 (unrelated) to 5 (indistinguishable layout and content).
  Rated <span id="count">0</span>/${items.length}.
  <button type="button" id="download">Download ratings.json</button>
  <label><input type="checkbox" id="reveal"> show keys and scores (after rating)</label>
</header>
${cards}
<script>
  const storeKey = ${JSON.stringify(`fixpoint-review:${title}`)};
  const ratings = JSON.parse(localStorage.getItem(storeKey) || "{}");
  const sync = () => {
    document.querySelectorAll(".rate button").forEach((b) => {
      b.classList.toggle("on", ratings[b.dataset.key] === Number(b.dataset.v));
    });
    document.getElementById("count").textContent = String(Object.keys(ratings).length);
    localStorage.setItem(storeKey, JSON.stringify(ratings));
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".rate button");
    if (!b) return;
    ratings[b.dataset.key] = Number(b.dataset.v);
    sync();
  });
  document.getElementById("reveal").addEventListener("change", (e) => {
    document.querySelectorAll(".score").forEach((p) => { p.hidden = !e.target.checked; });
  });
  document.getElementById("download").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(ratings, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ratings.json";
    a.click();
  });
  sync();
</script>
</body>
</html>
`;
}

export interface AgreementRow {
  key: string;
  human: number;
  traceVisual: number | null;
  currentVisual: number | null;
  composite: number;
}

export interface AgreementReport {
  rated: number;
  traceGraderVersions: string[];
  currentGraderVersion: string;
  spearmanTraceVisual: number | null;
  spearmanCurrentVisual: number | null;
  spearmanComposite: number | null;
  rows: AgreementRow[];
}

export function computeAgreement(
  items: readonly ReviewItem[],
  ratings: Readonly<Record<string, number>>,
): AgreementReport {
  const rows: AgreementRow[] = [];
  for (const item of items) {
    const human = ratings[item.key];
    if (typeof human !== "number") continue;
    rows.push({
      key: item.key,
      human,
      traceVisual: item.traceVisual,
      currentVisual: gradeVisual(item.candidatePng, item.referencePng).score,
      composite: item.composite,
    });
  }
  const paired = (pick: (r: AgreementRow) => number | null) => {
    const ok = rows.filter((r) => pick(r) !== null);
    return spearman(
      ok.map((r) => r.human),
      ok.map((r) => pick(r) as number),
    );
  };
  return {
    rated: rows.length,
    traceGraderVersions: [...new Set(items.map((i) => i.traceGraderVersion))],
    currentGraderVersion: GRADER_VERSION,
    spearmanTraceVisual: paired((r) => r.traceVisual),
    spearmanCurrentVisual: paired((r) => r.currentVisual),
    spearmanComposite: paired((r) => r.composite),
    rows,
  };
}

async function main(argv: string[]): Promise<void> {
  const { values } = parseArgs({
    args: argv,
    options: {
      run: { type: "string" },
      dataset: { type: "string" },
      out: { type: "string" },
      ratings: { type: "string" },
      seed: { type: "string", default: "20261225" },
    },
  });
  if (!values.run) {
    throw new Error(
      "usage: pnpm bench:review --run <results dir> [--out <file.html>] | --ratings <ratings.json>",
    );
  }
  const runDir = userPath(values.run);
  const items = loadReviewItems(runDir, resolveDatasetDir(values.dataset));
  if (items.length === 0) throw new Error(`no rendered candidates under ${runDir}`);

  if (values.ratings) {
    const ratings = JSON.parse(readFileSync(userPath(values.ratings), "utf8")) as Record<
      string,
      number
    >;
    const report = computeAgreement(items, ratings);
    const fmt = (v: number | null) => (v === null ? "n/a" : v.toFixed(3));
    console.log(`Rated candidates: ${report.rated}/${items.length}`);
    console.log(
      `Spearman vs human: visual at run time (${report.traceGraderVersions.join(", ")}) = ${fmt(report.spearmanTraceVisual)} | current visual (${report.currentGraderVersion}) = ${fmt(report.spearmanCurrentVisual)} | composite = ${fmt(report.spearmanComposite)}`,
    );
    for (const r of report.rows) {
      console.log(
        `${r.key.padEnd(16)} human=${r.human} trace=${fmt(r.traceVisual)} current=${fmt(r.currentVisual)} composite=${fmt(r.composite)}`,
      );
    }
    const outFile = join(runDir, "agreement.json");
    writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Saved ${repoRelative(outFile)}`);
    return;
  }

  const shuffled = seededShuffle(items, Number(values.seed));
  const title = `FixpointBench review: ${repoRelative(runDir) || runDir}`;
  const outFile = values.out ? userPath(values.out) : join(runDir, "review.html");
  writeFileSync(outFile, renderReviewHtml(shuffled, title), "utf8");
  console.log(`Wrote ${shuffled.length} candidates to ${repoRelative(outFile)}`);
}

const isMain =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMain) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
