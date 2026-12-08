import { type DockerOptions, runJobInDocker } from "./docker.js";
import { runJob } from "./run-job.js";
import {
  type RenderJobInput,
  RenderJobSchema,
  type RenderOutput,
  type RenderResult,
} from "./types.js";

export {
  type BrowserOutcome,
  CHROMIUM_ARGS,
  HARNESS_ORIGIN,
  PAGE_CSP,
} from "./browser.js";
export { BuildError, buildPage, isAllowedCandidatePackage, type PageBundle } from "./build.js";
export {
  DEFAULT_IMAGE,
  type DockerOptions,
  dockerBin,
  dockerImage,
  dockerRunArgs,
  SANDBOX_LIMITS,
} from "./docker.js";
export { comparePngs, type PixelDiff } from "./png.js";
export {
  CANDIDATE_PACKAGES,
  type HarnessProfile,
  PACKAGE_DIR,
  PAGE_DIR,
  profileFor,
  shadcnProfile,
} from "./profile.js";
export { BUILD_TIMEOUT_MS, HARNESS_VERSION, runJob } from "./run-job.js";
export * from "./types.js";

export interface RenderOptions extends DockerOptions {
  /**
   * `docker` (default): sandboxed container, the only mode for benchmark results.
   * `local`: this process + host Chromium, no isolation. Development and tests only.
   */
  mode?: "docker" | "local";
}

function decode(result: RenderResult): RenderOutput {
  const { screenshotPng, ...rest } = result;
  return screenshotPng ? { ...rest, screenshot: Buffer.from(screenshotPng, "base64") } : rest;
}

/** Render a candidate TSX string and return its screenshot, DOM, logs and timings. */
export async function render(
  input: RenderJobInput,
  opts: RenderOptions = {},
): Promise<RenderOutput> {
  const job = RenderJobSchema.parse(input);
  const result =
    (opts.mode ?? "docker") === "docker"
      ? await runJobInDocker(job, opts)
      : await runJob(job, { mode: "local" });
  return decode(result);
}
