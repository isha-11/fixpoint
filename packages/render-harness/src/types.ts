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
  /**
   * Probe step: in-page checks that run after the screenshot and DOM capture, in the same page,
   * before the browser closes. They have their own budget (`PROBE_TIMEOUT_MS`), separate from
   * `timeoutMs`, so a slow probe never turns a good render into a timeout.
   */
  probes: z
    .object({
      /** Run axe-core with these rule tags (e.g. `wcag2a`). */
      axe: z.object({ tags: z.array(z.string().regex(/^[\w.-]+$/)).min(1) }).optional(),
      /** Count visible text and visible interactive elements (the composite's content gate). */
      content: z.boolean().default(false),
    })
    .default({ content: false }),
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

/** Budget for the whole probe step, on top of the render budget. */
export const PROBE_TIMEOUT_MS = 15_000;

export const AxeViolationSchema = z.object({
  id: z.string(),
  impact: z.enum(["minor", "moderate", "serious", "critical"]).nullable(),
  tags: z.array(z.string()),
  help: z.string(),
  helpUrl: z.string().optional(),
  /** Number of offending nodes. */
  nodes: z.number().int(),
  /** CSS selectors of the first offending nodes (at most 5). */
  targets: z.array(z.string()),
});
export type AxeViolation = z.infer<typeof AxeViolationSchema>;

export const AxeProbeSchema = z.union([
  z.object({
    ok: z.literal(true),
    engine: z.string(),
    tags: z.array(z.string()),
    violations: z.array(AxeViolationSchema),
    passes: z.number().int(),
    incomplete: z.number().int(),
    durationMs: z.number(),
  }),
  z.object({ ok: z.literal(false), error: z.string(), durationMs: z.number() }),
]);
export type AxeProbe = z.infer<typeof AxeProbeSchema>;

export const ContentProbeSchema = z.union([
  z.object({
    ok: z.literal(true),
    /** Length of the page's visible text (`document.body.innerText`, whitespace collapsed). */
    visibleTextLength: z.number().int(),
    /** Visible interactive elements (links, buttons, form controls, focusable ARIA widgets). */
    interactiveCount: z.number().int(),
  }),
  z.object({ ok: z.literal(false), error: z.string() }),
]);
export type ContentProbe = z.infer<typeof ContentProbeSchema>;

export const ProbeResultsSchema = z.object({
  axe: AxeProbeSchema.optional(),
  content: ContentProbeSchema.optional(),
});
export type ProbeResults = z.infer<typeof ProbeResultsSchema>;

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
  /** Probe step results; present only for probes the job requested and only when status is ok. */
  probes: ProbeResultsSchema.optional(),
  viewport: ViewportSchema,
  colorScheme: z.enum(["light", "dark"]),
  timings: z.object({
    buildMs: z.number().optional(),
    browserMs: z.number().optional(),
    probeMs: z.number().optional(),
    totalMs: z.number(),
  }),
  env: RenderEnvSchema,
});
export type RenderResult = z.infer<typeof RenderResultSchema>;

/** What the host API returns: the result with the screenshot decoded. */
export type RenderOutput = Omit<RenderResult, "screenshotPng"> & { screenshot?: Buffer };

/** Line prefix that frames the result on the container's stdout. */
export const RESULT_MARKER = "@@FIXPOINT_RENDER_RESULT@@ ";
