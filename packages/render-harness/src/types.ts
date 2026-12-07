import { z } from "zod";

/**
 * Render job and result wire format (host ⇄ container, JSON).
 * The host sends one RenderJob on stdin; the container prints one RenderResult line on stdout.
 */

export const ViewportSchema = z.object({
  w: z.number().int().min(200).max(4096),
  h: z.number().int().min(200).max(4096),
});
export type Viewport = z.infer<typeof ViewportSchema>;

export const DEFAULT_VIEWPORT: Viewport = { w: 1280, h: 800 };
/** Wall-clock budget for one render inside the sandbox (build + browser), A1 §5 M2. */
export const DEFAULT_TIMEOUT_MS = 10_000;
/** Virtual time the page's timers run after mount before the screenshot (render grader window). */
export const DEFAULT_OBSERVE_MS = 3_000;
/** Fixed wall-clock time the page sees (`Date.now()`), so time-dependent UIs render identically. */
export const FIXED_TIME_ISO = "2026-01-15T10:30:00.000Z";

export const RenderJobSchema = z.object({
  /** Candidate module source. Must default-export a React component. */
  tsx: z.string().max(200_000),
  viewport: ViewportSchema.default(DEFAULT_VIEWPORT),
  /** `dark` adds `class="dark"` to <html> and emulates `prefers-color-scheme: dark`. */
  colorScheme: z.enum(["light", "dark"]).default("light"),
  observeMs: z.number().int().min(0).max(10_000).default(DEFAULT_OBSERVE_MS),
  timeoutMs: z.number().int().min(1_000).max(60_000).default(DEFAULT_TIMEOUT_MS),
  captureDom: z.boolean().default(true),
});
export type RenderJobInput = z.input<typeof RenderJobSchema>;
export type RenderJob = z.output<typeof RenderJobSchema>;

export const RenderStatusSchema = z.enum([
  /** Page loaded and a screenshot was taken. Errors may still have been logged; see `mounted`. */
  "ok",
  /** The TSX did not bundle (syntax error, import not available in the harness, policy violation). */
  "build-error",
  /** The render exceeded `timeoutMs` (e.g. an infinite loop) and was killed. */
  "timeout",
  /** The page or browser crashed, or the container was killed (e.g. memory limit). */
  "crash",
  /** The harness itself failed; not attributable to the candidate. */
  "harness-error",
]);
export type RenderStatus = z.infer<typeof RenderStatusSchema>;

export const ConsoleEntrySchema = z.object({
  type: z.string(),
  text: z.string(),
  url: z.string().optional(),
});
export const PageErrorSchema = z.object({ message: z.string(), stack: z.string().optional() });
export const BlockedRequestSchema = z.object({
  url: z.string(),
  /** `csp`: refused by the page's Content-Security-Policy; `route`: aborted by the harness router. */
  blockedBy: z.enum(["csp", "route", "websocket"]),
  resourceType: z.string().optional(),
  method: z.string().optional(),
  directive: z.string().optional(),
});
export type ConsoleEntry = z.infer<typeof ConsoleEntrySchema>;
export type PageError = z.infer<typeof PageErrorSchema>;
export type BlockedRequest = z.infer<typeof BlockedRequestSchema>;

export const RenderEnvSchema = z.object({
  harnessVersion: z.string(),
  mode: z.enum(["docker", "local"]),
  node: z.string(),
  platform: z.string(),
  playwright: z.string(),
  browser: z.string().optional(),
  image: z.string().optional(),
});
export type RenderEnv = z.infer<typeof RenderEnvSchema>;

export const RenderResultSchema = z.object({
  status: RenderStatusSchema,
  /** The candidate's tree committed (a layout effect placed after it ran). */
  mounted: z.boolean(),
  error: z.string().optional(),
  buildErrors: z.array(z.string()),
  console: z.array(ConsoleEntrySchema),
  pageErrors: z.array(PageErrorSchema),
  blockedRequests: z.array(BlockedRequestSchema),
  /** Viewport screenshot, PNG, base64 (wire format only; the host API decodes it). */
  screenshotPng: z.string().optional(),
  dom: z.string().optional(),
  viewport: ViewportSchema,
  colorScheme: z.enum(["light", "dark"]),
  timings: z.object({
    buildMs: z.number().optional(),
    browserMs: z.number().optional(),
    totalMs: z.number(),
  }),
  env: RenderEnvSchema,
});
export type RenderResult = z.infer<typeof RenderResultSchema>;

/** What the host API returns: the result with the screenshot decoded. */
export type RenderOutput = Omit<RenderResult, "screenshotPng"> & { screenshot?: Buffer };

/** Line prefix that frames the result on the container's stdout. */
export const RESULT_MARKER = "@@FIXPOINT_RENDER_RESULT@@ ";
