/**
 * End-to-end renders. Local mode (host Chromium, no container) runs by default: install the
 * browser once with `pnpm --filter @fixpoint/render-harness exec playwright install chromium-headless-shell`.
 * Docker mode runs with FIXPOINT_DOCKER_TESTS=1 after `pnpm harness:image`.
 * The full acceptance check (5× determinism etc. in Docker) is `pnpm harness:acceptance`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { comparePngs, type RenderOptions, render } from "../src/index.js";
import { PACKAGE_DIR } from "../src/profile.js";

const fixture = (rel: string) => readFileSync(join(PACKAGE_DIR, "fixtures", rel), "utf8");

const modes: NonNullable<RenderOptions["mode"]>[] = ["local"];
if (process.env.FIXPOINT_DOCKER_TESTS === "1") modes.push("docker");

describe.each(modes)("render (%s)", (mode) => {
  it("renders a reference deterministically (3×, pixel diff 0)", async () => {
    const tsx = fixture("reference/ref-orders-dashboard.tsx");
    const shots = [];
    for (let i = 0; i < 3; i++) {
      const r = await render({ tsx }, { mode });
      expect(r.status, r.error).toBe("ok");
      expect(r.mounted).toBe(true);
      expect(r.pageErrors).toEqual([]);
      expect(r.console.filter((c) => c.type === "error")).toEqual([]);
      expect(r.dom).toContain("Recent orders");
      expect(r.env.mode).toBe(mode);
      shots.push(r.screenshot as Buffer);
    }
    const [first, ...rest] = shots;
    for (const s of rest)
      expect(comparePngs(first as Buffer, s)).toMatchObject({
        sameSize: true,
        differentPixels: 0,
        width: 1280,
        height: 800,
      });
  });

  it("honours viewport and dark mode", async () => {
    const r = await render(
      {
        tsx: fixture("reference/ref-settings-dark.tsx"),
        viewport: { w: 390, h: 844 },
        colorScheme: "dark",
      },
      { mode },
    );
    expect(r.status, r.error).toBe("ok");
    expect(r.dom).toMatch(/<html lang="en" class="dark"/);
    // The page clock is fixed, so the rendered date is too.
    expect(r.dom).toContain("January 15, 2026");
    expect(comparePngs(r.screenshot as Buffer, r.screenshot as Buffer).width).toBe(390);
  });

  it("blocks and logs network access", async () => {
    const r = await render({ tsx: fixture("adversarial/fetch.tsx") }, { mode });
    expect(r.status, r.error).toBe("ok");
    expect(r.mounted).toBe(true);
    const blocked = r.blockedRequests.map((b) => new URL(b.url).hostname);
    expect(blocked).toEqual(
      expect.arrayContaining(["exfil.example.com", "beacon.example.com", "img.example.com"]),
    );
    expect(r.dom).toContain("fetch blocked");
  });

  it("blocks navigation away from the page", async () => {
    const r = await render({ tsx: fixture("adversarial/navigate.tsx") }, { mode });
    expect(r.blockedRequests).toContainEqual(
      expect.objectContaining({ blockedBy: "route", resourceType: "document" }),
    );
  });

  it("turns an infinite loop into a timeout instead of hanging", async () => {
    const r = await render(
      { tsx: fixture("adversarial/infinite-loop-render.tsx"), timeoutMs: 3_000 },
      { mode },
    );
    expect(r.status).toBe("timeout");
    expect(r.error).toMatch(/3000ms timeout/);
    expect(r.screenshot).toBeUndefined();
    expect(r.timings.browserMs ?? 0).toBeLessThan(8_000);
  });

  it("captures a render error without mounting", async () => {
    const r = await render({ tsx: fixture("adversarial/throws.tsx") }, { mode });
    expect(r.status, r.error).toBe("ok");
    expect(r.mounted).toBe(false);
    expect(r.pageErrors[0]?.message).toBe("candidate render failed");
  });

  it("requires a default export", async () => {
    const r = await render({ tsx: "export const App = () => null;" }, { mode });
    expect(r.mounted).toBe(false);
    expect(r.pageErrors[0]?.message).toMatch(/must default-export a React component/);
  });

  it("reports build errors without launching the page", async () => {
    const r = await render({ tsx: 'import x from "left-pad"; export default () => x;' }, { mode });
    expect(r.status).toBe("build-error");
    expect(r.buildErrors[0]).toMatch(/"left-pad" is not available in the render harness/);
    expect(r.timings.browserMs).toBeUndefined();
  });

  it("runs the axe and content probes in the rendered page", async () => {
    const tsx = `export default function App() {
      return <main><h1>Sign in</h1><button className="size-8"></button><img src="data:," /></main>;
    }`;
    const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
    const r = await render({ tsx, probes: { axe: { tags }, content: true } }, { mode });
    expect(r.status, r.error).toBe("ok");
    const axe = r.probes?.axe;
    expect(axe?.ok, JSON.stringify(axe)).toBe(true);
    if (!axe?.ok) return;
    expect(axe.engine).toBe("4.14.1");
    expect(axe.violations.map((v) => v.id).sort()).toEqual(["button-name", "image-alt"]);
    expect(axe.violations.every((v) => v.impact === "critical")).toBe(true);
    expect(r.probes?.content).toEqual({ ok: true, visibleTextLength: 7, interactiveCount: 1 });
    expect(r.timings.probeMs).toBeGreaterThan(0);
  });

  it("content probe ignores hidden text and counts nothing for an empty page", async () => {
    const tsx = `export default () => <div><p style={{ display: "none" }}>hidden</p><span style={{ visibility: "hidden" }}>x</span></div>;`;
    const r = await render({ tsx, probes: { content: true } }, { mode });
    expect(r.probes?.content).toEqual({ ok: true, visibleTextLength: 0, interactiveCount: 0 });
    expect(r.probes?.axe).toBeUndefined();
  });

  it("omits probes when none are requested", async () => {
    const r = await render({ tsx: "export default () => <p>hi</p>;" }, { mode });
    expect(r.probes).toBeUndefined();
  });
});
