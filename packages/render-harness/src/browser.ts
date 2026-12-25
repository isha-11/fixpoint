/**
 * Load a bundled page in a fresh headless Chromium and capture it deterministically.
 *
 * Network: the page is served from memory through Playwright routing at a fake origin.
 * Everything else is refused twice: by the page's CSP (`connect-src 'none'`, no external
 * sources) and by the router (abort + log). In Docker, `--network none` is the third layer.
 *
 * Determinism: fixed viewport, deviceScaleFactor 1, locale/timezone, fixed `Date`, seeded
 * `Math.random`/`crypto.randomUUID`, fake timers advanced by `observeMs` of virtual time,
 * animations/transitions disabled, caret hidden.
 */
import { AxeBuilder } from "@axe-core/playwright";
import { type Browser, chromium, type Page } from "playwright";
import type { PageBundle } from "./build.js";
import type {
  AxeProbe,
  BlockedRequest,
  ConsoleEntry,
  ContentProbe,
  PageError,
  ProbeResults,
  RenderJob,
} from "./types.js";
import { FIXED_TIME_ISO, PROBE_TIMEOUT_MS } from "./types.js";

export const HARNESS_ORIGIN = "http://fixpoint.harness";

export const PAGE_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** Chromium flags. Host resolution is disabled too, so nothing can reach DNS even if routing missed it. */
export const CHROMIUM_ARGS = [
  "--host-resolver-rules=MAP * ~NOTFOUND",
  "--disable-background-networking",
  "--disable-component-update",
  "--disable-domain-reliability",
  "--disable-sync",
  "--no-first-run",
  "--disable-gpu",
  "--force-color-profile=srgb",
  "--disable-lcd-text",
  "--font-render-hinting=none",
];

/** Runs in every frame before page scripts. */
const INIT_SCRIPT = `(() => {
  let s = 0x2f6b1a3d;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = rand;
  if (globalThis.crypto && typeof crypto.randomUUID === "function") {
    const hex = () => Math.floor(rand() * 16).toString(16);
    crypto.randomUUID = () =>
      "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) =>
        c === "x" ? hex() : ((Math.floor(rand() * 4) + 8).toString(16)));
  }
  document.addEventListener("securitypolicyviolation", (e) => {
    const report = globalThis.__fixpointBlocked;
    if (typeof report === "function") {
      report({ url: String(e.blockedURI), directive: String(e.effectiveDirective) });
    }
  }, true);
})();`;

export class DeadlineError extends Error {
  override name = "DeadlineError";
}

export function withDeadline<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new DeadlineError(`${label} exceeded ${ms}ms`)), ms);
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

export interface BrowserOutcome {
  status: "ok" | "timeout" | "crash";
  mounted: boolean;
  error?: string;
  console: ConsoleEntry[];
  pageErrors: PageError[];
  blockedRequests: BlockedRequest[];
  screenshot?: Buffer;
  dom?: string;
  probes?: ProbeResults;
  probeMs?: number;
  browserVersion?: string;
}

const MAX_LOG_ENTRIES = 200;
const MAX_TEXT = 2_000;
const clip = (s: string) => (s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s);

function push<T>(list: T[], item: T): void {
  if (list.length < MAX_LOG_ENTRIES) list.push(item);
}

/** Render `bundle` and screenshot it. Never throws for candidate behaviour; returns an outcome. */
export async function renderBundle(
  bundle: PageBundle,
  job: RenderJob,
  budgetMs: number,
): Promise<BrowserOutcome> {
  const out: BrowserOutcome = {
    status: "ok",
    mounted: false,
    console: [],
    pageErrors: [],
    blockedRequests: [],
  };
  let crashed = false;
  let page: Page | undefined;
  // Launching is harness work (no candidate code yet), so it is outside the render budget.
  const browser: Browser = await chromium.launch({
    headless: true,
    args: CHROMIUM_ARGS,
    timeout: 30_000,
  });
  out.browserVersion = browser.version();

  const run = async () => {
    const context = await browser.newContext({
      viewport: { width: job.viewport.w, height: job.viewport.h },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      locale: "en-US",
      timezoneId: "UTC",
      colorScheme: job.colorScheme,
      reducedMotion: "reduce",
      forcedColors: "none",
      serviceWorkers: "block",
      acceptDownloads: false,
      javaScriptEnabled: true,
    });
    await context.clock.install({ time: new Date(FIXED_TIME_ISO) });
    await context.exposeBinding("__fixpointBlocked", (_source, info: unknown) => {
      const i = (info ?? {}) as { url?: unknown; directive?: unknown };
      push(out.blockedRequests, {
        url: clip(String(i.url ?? "")),
        blockedBy: "csp",
        directive: String(i.directive ?? ""),
      });
    });
    await context.addInitScript({ content: INIT_SCRIPT });

    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === HARNESS_ORIGIN) {
        const path = url.pathname === "/" ? "/index.html" : url.pathname;
        const file = bundle.get(path);
        if (file && request.method() === "GET") {
          const headers: Record<string, string> = {
            "content-type": file.contentType,
            "cache-control": "no-store",
          };
          if (path.endsWith(".html")) headers["content-security-policy"] = PAGE_CSP;
          await route.fulfill({ status: 200, headers, body: Buffer.from(file.body) });
          return;
        }
        await route.fulfill({ status: 404, body: "" });
        return;
      }
      push(out.blockedRequests, {
        url: clip(request.url()),
        blockedBy: "route",
        resourceType: request.resourceType(),
        method: request.method(),
      });
      await route.abort("blockedbyclient");
    });
    await context.routeWebSocket(/.*/, (ws) => {
      push(out.blockedRequests, { url: clip(ws.url()), blockedBy: "websocket" });
      void ws.close({ code: 1008, reason: "blocked by render harness" });
    });

    page = await context.newPage();
    const p = page;
    p.on("console", (msg) => {
      const loc = msg.location();
      push(out.console, {
        type: msg.type(),
        text: clip(msg.text()),
        ...(loc.url ? { url: clip(loc.url) } : {}),
      });
    });
    p.on("pageerror", (err) => {
      push(out.pageErrors, {
        message: clip(err.message),
        ...(err.stack ? { stack: clip(err.stack) } : {}),
      });
    });
    p.on("crash", () => {
      crashed = true;
    });

    await p.goto(`${HARNESS_ORIGIN}/`, { waitUntil: "load", timeout: 0 });
    // Let React flush passive effects scheduled at mount (real-time tasks), then run the
    // page's timers for `observeMs` of virtual time, then let the resulting work settle.
    const settle = () =>
      p.evaluate(
        () =>
          new Promise<void>((resolve) => {
            const ch = new MessageChannel();
            let n = 0;
            ch.port1.onmessage = () => (++n < 5 ? ch.port2.postMessage(0) : resolve());
            ch.port2.postMessage(0);
          }),
      );
    await settle();
    if (job.observeMs > 0) await p.clock.runFor(job.observeMs);
    await settle();
    // String expressions: this file is compiled without DOM types.
    await p.evaluate("document.fonts.ready.then(() => undefined)");
    out.mounted = (await p.evaluate("document.documentElement.dataset.fixpointMounted")) === "true";
    out.screenshot = await p.screenshot({
      type: "png",
      fullPage: false,
      animations: "disabled",
      caret: "hide",
      scale: "css",
      timeout: 0,
    });
    if (job.captureDom) out.dom = await p.content();
  };

  try {
    await withDeadline(run(), budgetMs, "render");
    if (page && (job.probes.axe || job.probes.content)) {
      const tProbe = performance.now();
      out.probes = await runProbes(page, job);
      out.probeMs = Math.round(performance.now() - tProbe);
    }
  } catch (err) {
    delete out.screenshot;
    delete out.dom;
    delete out.probes;
    if (err instanceof DeadlineError) {
      out.status = "timeout";
      out.error = `render exceeded the ${budgetMs}ms timeout (page killed)`;
    } else {
      out.status = "crash";
      out.error = clip(err instanceof Error ? err.message : String(err));
    }
  } finally {
    await withDeadline(browser.close(), 5_000, "browser.close").catch(() => {});
  }
  if (crashed && out.status === "ok") {
    out.status = "crash";
    out.error = "page crashed";
    delete out.probes;
  }
  return out;
}

/**
 * Visible text and visible interactive elements, measured in the page (layout-aware).
 * A string expression: this file is compiled without DOM types.
 */
const CONTENT_PROBE = `(() => {
  const text = (document.body ? document.body.innerText : "").replace(/\\s+/g, " ").trim();
  const selector = [
    "a[href]", "button", "input:not([type=hidden])", "select", "textarea", "summary",
    "[role=button]", "[role=link]", "[role=checkbox]", "[role=radio]", "[role=switch]",
    "[role=tab]", "[role=menuitem]", "[role=slider]", "[role=combobox]", "[role=textbox]",
    "[contenteditable=''], [contenteditable=true]", "[tabindex]:not([tabindex='-1'])",
  ].join(",");
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility === "visible" && Number(cs.opacity) > 0;
  };
  const interactiveCount = Array.from(document.querySelectorAll(selector)).filter(visible).length;
  return { visibleTextLength: text.length, interactiveCount };
})()`;

const MAX_TARGETS = 5;

async function axeProbe(page: Page, tags: string[]): Promise<AxeProbe> {
  const t0 = performance.now();
  try {
    const r = await new AxeBuilder({ page }).withTags(tags).analyze();
    return {
      ok: true,
      engine: r.testEngine.version,
      tags,
      violations: r.violations.map((v) => ({
        id: v.id,
        impact: v.impact ?? null,
        tags: v.tags,
        help: clip(v.help),
        ...(v.helpUrl ? { helpUrl: v.helpUrl } : {}),
        nodes: v.nodes.length,
        targets: v.nodes.slice(0, MAX_TARGETS).map((n) => clip(n.target.join(" "))),
      })),
      passes: r.passes.length,
      incomplete: r.incomplete.length,
      durationMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    return {
      ok: false,
      error: clip(err instanceof Error ? err.message : String(err)),
      durationMs: Math.round(performance.now() - t0),
    };
  }
}

async function contentProbe(page: Page): Promise<ContentProbe> {
  try {
    const r = (await page.evaluate(CONTENT_PROBE)) as {
      visibleTextLength: number;
      interactiveCount: number;
    };
    return {
      ok: true,
      visibleTextLength: r.visibleTextLength,
      interactiveCount: r.interactiveCount,
    };
  } catch (err) {
    return { ok: false, error: clip(err instanceof Error ? err.message : String(err)) };
  }
}

/**
 * The probe step: runs after the screenshot and DOM capture, in the same page, before the
 * browser closes. Its own deadline; a probe that fails or overruns reports `ok: false`
 * instead of changing the render status.
 */
async function runProbes(page: Page, job: RenderJob): Promise<ProbeResults> {
  const probes: ProbeResults = {};
  const work = async () => {
    if (job.probes.content) probes.content = await contentProbe(page);
    if (job.probes.axe) probes.axe = await axeProbe(page, job.probes.axe.tags);
  };
  try {
    await withDeadline(work(), PROBE_TIMEOUT_MS, "probes");
  } catch (err) {
    const error = clip(err instanceof Error ? err.message : String(err));
    if (job.probes.content && !probes.content) probes.content = { ok: false, error };
    if (job.probes.axe && !probes.axe)
      probes.axe = { ok: false, error, durationMs: PROBE_TIMEOUT_MS };
  }
  return probes;
}
