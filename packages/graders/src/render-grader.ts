/**
 * render grader: the candidate mounts, with no uncaught error and no `console.error` within the
 * render window (3 s of virtual time after mount). Console errors that only report a request the
 * sandbox blocked (CSP refusals, `ERR_BLOCKED_BY_CLIENT`) are not counted: the candidate's network
 * attempts are listed in `details.networkAttempts` and are not scored.
 */
import type { BlockedRequest, ConsoleEntry, RenderOutput } from "@fixpoint/render-harness";
import type { GraderResult } from "./types.js";

/** True when `entry` is the browser's report of a request in `blocked`. */
export function isBlockedRequestNoise(entry: ConsoleEntry, blocked: BlockedRequest[]): boolean {
  if (entry.type !== "error" || blocked.length === 0) return false;
  const mentions = (b: BlockedRequest) =>
    b.url.length > 0 && (entry.text.includes(b.url) || entry.url === b.url);
  const csp = /Content Security Policy/.test(entry.text);
  const blockedByClient = /ERR_BLOCKED_BY_CLIENT|Failed to load resource/.test(entry.text);
  return (csp || blockedByClient) && blocked.some(mentions);
}

const MAX_LISTED = 20;

export function gradeRender(r: RenderOutput): GraderResult {
  const errors = r.console.filter((c) => c.type === "error");
  const ignored = errors.filter((c) => isBlockedRequestNoise(c, r.blockedRequests));
  const counted = errors.filter((c) => !ignored.includes(c));
  const pass = r.status === "ok" && r.mounted && r.pageErrors.length === 0 && counted.length === 0;
  return {
    grader: "render",
    applicable: true,
    pass,
    score: pass ? 1 : 0,
    details: {
      status: r.status,
      mounted: r.mounted,
      ...(r.error ? { error: r.error } : {}),
      ...(r.buildErrors.length ? { buildErrors: r.buildErrors } : {}),
      pageErrors: r.pageErrors.slice(0, MAX_LISTED),
      consoleErrors: counted.slice(0, MAX_LISTED),
      ignoredConsoleErrors: ignored.length,
      networkAttempts: r.blockedRequests.slice(0, MAX_LISTED),
      timings: r.timings,
    },
    durationMs: r.timings.totalMs - (r.timings.probeMs ?? 0),
  };
}
