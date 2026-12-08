/**
 * A1-M2 acceptance check: `pnpm harness:acceptance [--local] [--runs 5]`.
 *
 *  1. determinism: each reference fixture rendered N× (default 5) → pixel diff 0 vs the first
 *  2. network: fetch/beacon/image/navigation attempts are blocked and logged
 *  3. timeout: infinite loops (during render and in an effect) → `timeout`, not a hang
 *  4. sandbox probes (Docker only): no network, read-only FS, non-root, memory cap
 *  5. containment: a forbidden import fails the build; a memory bomb is contained
 *
 * Writes acceptance/report.<mode>.json (docker or local) and one screenshot per reference to acceptance/.
 */
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { dockerBin, dockerImage, dockerRunArgs, SANDBOX_LIMITS } from "../docker.js";
import { comparePngs, render } from "../index.js";
import { PACKAGE_DIR } from "../profile.js";
import { BUILD_TIMEOUT_MS } from "../run-job.js";
import { DEFAULT_TIMEOUT_MS, type RenderJobInput, type RenderOutput } from "../types.js";

const { values } = parseArgs({
  options: {
    local: { type: "boolean", default: false },
    runs: { type: "string", default: "5" },
    concurrency: { type: "string", default: "3" },
  },
});
const mode = values.local ? "local" : "docker";
const runs = Number(values.runs);
const concurrency = Number(values.concurrency);
const fixtures = join(PACKAGE_DIR, "fixtures");
const outDir = join(PACKAGE_DIR, "acceptance");
mkdirSync(outDir, { recursive: true });

interface Check {
  name: string;
  pass: boolean;
  detail: Record<string, unknown>;
}
const checks: Check[] = [];
function record(name: string, pass: boolean, detail: Record<string, unknown>): void {
  checks.push({ name, pass, detail });
  console.error(`${pass ? "PASS" : "FAIL"}  ${name}  ${JSON.stringify(detail)}`);
}

const read = (rel: string) => readFileSync(join(fixtures, rel), "utf8");
const job = (rel: string): RenderJobInput => ({
  tsx: read(rel),
  colorScheme: rel.includes("dark") ? "dark" : "light",
});
const summary = (r: RenderOutput) => ({
  status: r.status,
  mounted: r.mounted,
  error: r.error,
  totalMs: r.timings.totalMs,
  buildMs: r.timings.buildMs,
  browserMs: r.timings.browserMs,
});

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i] as T);
      }
    }),
  );
  return out;
}

const t0 = performance.now();
let env: RenderOutput["env"] | undefined;

// 1. Determinism ---------------------------------------------------------------------------
const refs = readdirSync(join(fixtures, "reference")).filter((f) => f.endsWith(".tsx"));
for (const ref of refs) {
  const rel = `reference/${ref}`;
  const results = await pool(
    Array.from({ length: runs }, (_, i) => i),
    concurrency,
    () => render(job(rel), { mode }),
  );
  env ??= results[0]?.env;
  const first = results[0];
  const clean = results.every(
    (r) =>
      r.status === "ok" &&
      r.mounted &&
      r.screenshot &&
      r.pageErrors.length === 0 &&
      !r.console.some((c) => c.type === "error"),
  );
  const diffs = results
    .slice(1)
    .map((r) =>
      first?.screenshot && r.screenshot
        ? comparePngs(first.screenshot, r.screenshot).differentPixels
        : -1,
    );
  if (first?.screenshot)
    writeFileSync(join(outDir, ref.replace(/\.tsx$/, ".png")), first.screenshot);
  record(`determinism: ${ref} ×${runs} → pixel diff 0`, clean && diffs.every((d) => d === 0), {
    differentPixels: diffs,
    statuses: results.map((r) => r.status),
    totalMs: results.map((r) => r.timings.totalMs),
  });
}

// 2. Network --------------------------------------------------------------------------------
{
  const r = await render(job("adversarial/fetch.tsx"), { mode });
  const urls = r.blockedRequests.map((b) => `${b.blockedBy}:${b.url}`);
  const want = ["exfil.example.com", "beacon.example.com", "img.example.com"];
  record(
    "network: fetch(), sendBeacon and an external <img> are blocked and logged",
    r.status === "ok" && want.every((h) => r.blockedRequests.some((b) => b.url.includes(h))),
    { ...summary(r), blocked: urls },
  );
}
{
  const r = await render(job("adversarial/navigate.tsx"), { mode });
  record(
    "network: top-level navigation is blocked by the router and logged",
    r.blockedRequests.some(
      (b) => b.blockedBy === "route" && b.url.includes("navigate.example.com"),
    ),
    { ...summary(r), blocked: r.blockedRequests },
  );
}

// 3. Timeouts -------------------------------------------------------------------------------
for (const rel of [
  "adversarial/infinite-loop-render.tsx",
  "adversarial/infinite-loop-effect.tsx",
]) {
  const r = await render(job(rel), { mode });
  // "Not a hang": the result arrives with a timeout status, well before the container kill.
  const hardLimit = BUILD_TIMEOUT_MS + DEFAULT_TIMEOUT_MS + 20_000;
  record(
    `timeout: ${rel} → timeout error, not a hang`,
    r.status === "timeout" && r.timings.totalMs < hardLimit,
    summary(r),
  );
}

// 4. Containment ----------------------------------------------------------------------------
{
  const r = await render(job("adversarial/forbidden-import.tsx"), { mode });
  record(
    'containment: `import … from "/etc/passwd?raw"` fails the build',
    r.status === "build-error",
    {
      ...summary(r),
      buildErrors: r.buildErrors,
    },
  );
}
{
  const r = await render(job("adversarial/throws.tsx"), { mode });
  record(
    "containment: a component that throws → not mounted, error captured",
    r.status === "ok" && !r.mounted && r.pageErrors.length > 0,
    { ...summary(r), pageErrors: r.pageErrors.map((e) => e.message) },
  );
}
if (mode === "docker") {
  const r = await render(job("adversarial/memory-bomb.tsx"), { mode });
  record(
    `containment: memory bomb is contained by the ${SANDBOX_LIMITS.memory} cap (crash or timeout, result returned)`,
    r.status === "crash" || r.status === "timeout",
    summary(r),
  );
}

// 5. Sandbox probes (Docker) ----------------------------------------------------------------
if (mode === "docker") {
  const bin = dockerBin();
  const image = dockerImage();
  const probe = (script: string) =>
    spawnSync(
      bin,
      dockerRunArgs(image, `fixpoint-probe-${randomUUID()}`, {
        entrypoint: "node",
        args: ["-e", script],
      }),
      { encoding: "utf8", timeout: 60_000 },
    );
  const net = probe(
    "fetch('https://example.com').then(()=>{console.log('REACHED');process.exit(1)},e=>{console.log('NO-NETWORK '+(e.cause?.code??e.message));process.exit(0)})",
  );
  record("sandbox: container has no network (Node fetch fails)", net.status === 0, {
    stdout: net.stdout.trim(),
  });
  const fsProbe = probe(
    "const fs=require('fs');const r={};for(const p of ['/app/x','/opt/fixpoint/x','/tmp/x']){try{fs.writeFileSync(p,'x');r[p]='writable'}catch(e){r[p]=e.code}}console.log(JSON.stringify({w:r,uid:process.getuid(),mem:require('fs').readFileSync('/sys/fs/cgroup/memory.max','utf8').trim()}))",
  );
  let parsed: { w: Record<string, string>; uid: number; mem: string } | undefined;
  try {
    parsed = JSON.parse(fsProbe.stdout.trim());
  } catch {}
  record(
    "sandbox: read-only root FS (only /tmp writable), non-root user, 1 GiB memory cap",
    !!parsed &&
      parsed.w["/app/x"] === "EROFS" &&
      parsed.w["/opt/fixpoint/x"] === "EROFS" &&
      parsed.w["/tmp/x"] === "writable" &&
      parsed.uid !== 0 &&
      parsed.mem === String(1024 ** 3),
    { probe: parsed ?? fsProbe.stdout.trim(), stderr: fsProbe.stderr.trim().slice(0, 500) },
  );
}

const passed = checks.every((c) => c.pass);
const report = {
  milestone: "A1-M2",
  mode,
  runs,
  passed,
  date: new Date().toISOString(),
  env,
  durationMs: Math.round(performance.now() - t0),
  checks,
};
writeFileSync(join(outDir, `report.${mode}.json`), `${JSON.stringify(report, null, 2)}\n`);
console.error(
  `\n${passed ? "ACCEPTANCE PASSED" : "ACCEPTANCE FAILED"}: ${checks.filter((c) => c.pass).length}/${checks.length} checks (${mode}) → acceptance/report.${mode}.json`,
);
process.exit(passed ? 0 : 1);
