/**
 * One render, in this process: bundle the candidate, then load it in Chromium.
 * Inside the Docker image this is the container's whole job (see cli/job.ts). Running it
 * directly on a host ("local" mode) is for development only: no container isolation.
 */
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createShadcnAdapter } from "@fixpoint/ds-adapter";
import { DeadlineError, renderBundle, withDeadline } from "./browser.js";
import { BuildError, buildPage, type PageBundle } from "./build.js";
import { type HarnessProfile, PACKAGE_DIR, profileFor } from "./profile.js";
import type { RenderEnv, RenderJob, RenderResult } from "./types.js";

/** Cap on bundling. Bundling never executes candidate code; this only bounds pathological input. */
export const BUILD_TIMEOUT_MS = 30_000;

const require = createRequire(import.meta.url);

export const HARNESS_VERSION: string = (
  JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as { version: string }
).version;

function playwrightVersion(): string {
  return (require("playwright/package.json") as { version: string }).version;
}

let cachedProfile: HarnessProfile | undefined;
function defaultProfile(): HarnessProfile {
  cachedProfile ??= profileFor(createShadcnAdapter());
  return cachedProfile;
}

export async function runJob(
  job: RenderJob,
  opts: { mode: RenderEnv["mode"]; image?: string; profile?: HarnessProfile } = { mode: "local" },
): Promise<RenderResult> {
  const t0 = performance.now();
  const env: RenderEnv = {
    harnessVersion: HARNESS_VERSION,
    mode: opts.mode,
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    playwright: playwrightVersion(),
    ...(opts.image ? { image: opts.image } : {}),
  };
  const base: RenderResult = {
    status: "ok",
    mounted: false,
    buildErrors: [],
    console: [],
    pageErrors: [],
    blockedRequests: [],
    viewport: job.viewport,
    colorScheme: job.colorScheme,
    timings: { totalMs: 0 },
    env,
  };
  const elapsed = () => Math.round(performance.now() - t0);

  const workDir = await mkdtemp(join(tmpdir(), "fixpoint-render-"));
  try {
    let bundle: PageBundle;
    const tBuild = performance.now();
    try {
      bundle = await withDeadline(
        buildPage(job, opts.profile ?? defaultProfile(), workDir),
        BUILD_TIMEOUT_MS,
        "build",
      );
    } catch (err) {
      base.timings.buildMs = Math.round(performance.now() - tBuild);
      if (err instanceof BuildError) {
        return {
          ...base,
          status: "build-error",
          buildErrors: [err.message],
          timings: { ...base.timings, totalMs: elapsed() },
        };
      }
      if (err instanceof DeadlineError) {
        return {
          ...base,
          status: "timeout",
          error: err.message,
          timings: { ...base.timings, totalMs: elapsed() },
        };
      }
      throw err;
    }
    base.timings.buildMs = Math.round(performance.now() - tBuild);

    const tBrowser = performance.now();
    const outcome = await renderBundle(bundle, job, job.timeoutMs);
    if (outcome.browserVersion) env.browser = outcome.browserVersion;
    return {
      ...base,
      status: outcome.status,
      mounted: outcome.mounted,
      ...(outcome.error ? { error: outcome.error } : {}),
      console: outcome.console,
      pageErrors: outcome.pageErrors,
      blockedRequests: outcome.blockedRequests,
      ...(outcome.screenshot ? { screenshotPng: outcome.screenshot.toString("base64") } : {}),
      ...(outcome.dom !== undefined ? { dom: outcome.dom } : {}),
      ...(outcome.probes ? { probes: outcome.probes } : {}),
      timings: {
        ...base.timings,
        browserMs: Math.round(performance.now() - tBrowser),
        ...(outcome.probeMs !== undefined ? { probeMs: outcome.probeMs } : {}),
        totalMs: elapsed(),
      },
    };
  } catch (err) {
    return {
      ...base,
      status: "harness-error",
      error: err instanceof Error ? (err.stack ?? err.message) : String(err),
      timings: { ...base.timings, totalMs: elapsed() },
    };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
