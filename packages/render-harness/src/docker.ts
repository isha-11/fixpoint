/**
 * Host side of a sandboxed render: one short-lived container per render.
 * Job JSON goes in on stdin; one framed result line comes back on stdout.
 */
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { HARNESS_VERSION } from "./run-job.js";
import {
  PROBE_TIMEOUT_MS,
  RESULT_MARKER,
  type RenderEnv,
  type RenderJob,
  type RenderResult,
  RenderResultSchema,
} from "./types.js";

export const DEFAULT_IMAGE = `fixpoint/render-harness:${HARNESS_VERSION}`;

export interface DockerOptions {
  /** Docker CLI. Default: `$FIXPOINT_DOCKER` or `docker`. */
  docker?: string;
  /** Image reference. Default: `$FIXPOINT_RENDER_IMAGE` or `fixpoint/render-harness:<version>`. */
  image?: string;
  /** Extra wall-clock allowance over the in-container budgets before the container is killed. */
  startupSlackMs?: number;
}

export const SANDBOX_LIMITS = {
  memory: "1g",
  tmpfsSize: "256m",
  pids: 512,
} as const;

export function dockerBin(opts: DockerOptions = {}): string {
  return opts.docker ?? process.env.FIXPOINT_DOCKER ?? "docker";
}

export function dockerImage(opts: DockerOptions = {}): string {
  return opts.image ?? process.env.FIXPOINT_RENDER_IMAGE ?? DEFAULT_IMAGE;
}

/**
 * `docker run` arguments for one render. Every flag here is part of the sandbox (ADR 0006):
 * no network, read-only root FS (only a small tmpfs at /tmp), 1 GB memory with no swap,
 * a process cap, no Linux capabilities, no privilege escalation, a non-root user.
 */
export function dockerRunArgs(
  image: string,
  name: string,
  /** Override the entrypoint (sandbox probes in the acceptance check). */
  command?: { entrypoint: string; args: string[] },
): string[] {
  const tail = command ? ["--entrypoint", command.entrypoint, image, ...command.args] : [image];
  return [
    "run",
    "--rm",
    "-i",
    "--name",
    name,
    "--network",
    "none",
    "--read-only",
    "--tmpfs",
    `/tmp:rw,nosuid,nodev,size=${SANDBOX_LIMITS.tmpfsSize}`,
    "--memory",
    SANDBOX_LIMITS.memory,
    "--memory-swap",
    SANDBOX_LIMITS.memory,
    "--pids-limit",
    String(SANDBOX_LIMITS.pids),
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "--user",
    "pwuser",
    "--log-driver",
    "none",
    ...tail,
  ];
}

export function parseResultLine(stdout: string): RenderResult | undefined {
  const line = stdout
    .split(/\r?\n/)
    .reverse()
    .find((l) => l.startsWith(RESULT_MARKER));
  if (!line) return undefined;
  return RenderResultSchema.parse(JSON.parse(line.slice(RESULT_MARKER.length)));
}

function failure(
  job: RenderJob,
  status: RenderResult["status"],
  error: string,
  totalMs: number,
  image: string,
): RenderResult {
  const env: RenderEnv = {
    harnessVersion: HARNESS_VERSION,
    mode: "docker",
    node: "",
    platform: "",
    playwright: "",
    image,
  };
  return {
    status,
    mounted: false,
    error,
    buildErrors: [],
    console: [],
    pageErrors: [],
    blockedRequests: [],
    viewport: job.viewport,
    colorScheme: job.colorScheme,
    timings: { totalMs },
    env,
  };
}

export async function runJobInDocker(
  job: RenderJob,
  opts: DockerOptions = {},
  buildBudgetMs = 30_000,
): Promise<RenderResult> {
  const bin = dockerBin(opts);
  const image = dockerImage(opts);
  const name = `fixpoint-render-${randomUUID()}`;
  const probeBudgetMs = job.probes.axe || job.probes.content ? PROBE_TIMEOUT_MS : 0;
  const hardLimitMs =
    buildBudgetMs + job.timeoutMs + probeBudgetMs + (opts.startupSlackMs ?? 20_000);
  const t0 = performance.now();
  const elapsed = () => Math.round(performance.now() - t0);

  return new Promise<RenderResult>((resolve) => {
    let stdout = "";
    let stderr = "";
    let killedByWatchdog = false;
    const child = spawn(bin, dockerRunArgs(image, name), { stdio: ["pipe", "pipe", "pipe"] });
    const watchdog = setTimeout(() => {
      killedByWatchdog = true;
      spawn(bin, ["kill", name], { stdio: "ignore" }).on("error", () => {});
      child.kill();
    }, hardLimitMs);

    child.stdout.setEncoding("utf8").on("data", (d: string) => {
      stdout += d;
    });
    child.stderr.setEncoding("utf8").on("data", (d: string) => {
      if (stderr.length < 20_000) stderr += d;
    });
    child.on("error", (err) => {
      clearTimeout(watchdog);
      resolve(
        failure(
          job,
          "harness-error",
          `cannot run ${bin}: ${err.message} (set FIXPOINT_DOCKER to the docker CLI path)`,
          elapsed(),
          image,
        ),
      );
    });
    child.on("close", (code) => {
      clearTimeout(watchdog);
      if (killedByWatchdog) {
        resolve(
          failure(job, "timeout", `container killed after ${hardLimitMs}ms`, elapsed(), image),
        );
        return;
      }
      let result: RenderResult | undefined;
      try {
        result = parseResultLine(stdout);
      } catch (err) {
        resolve(
          failure(job, "harness-error", `unreadable result: ${String(err)}`, elapsed(), image),
        );
        return;
      }
      if (!result) {
        const oom = code === 137;
        resolve(
          failure(
            job,
            oom ? "crash" : "harness-error",
            oom
              ? "container killed (exit 137: memory limit)"
              : `container exited ${code} without a result: ${stderr.trim().slice(-2_000)}`,
            elapsed(),
            image,
          ),
        );
        return;
      }
      result.timings.totalMs = elapsed();
      result.env.image = image;
      resolve(result);
    });
    child.stdin.end(JSON.stringify(job));
  });
}
