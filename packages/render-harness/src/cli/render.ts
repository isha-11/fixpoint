/**
 * Render one TSX file: `pnpm harness:render <file.tsx> [--out shot.png] [--dark] [--viewport 1280x800] [--local] [--json]`
 * Prints a summary (or the full result with --json, minus the screenshot bytes).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { render } from "../index.js";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    dark: { type: "boolean", default: false },
    viewport: { type: "string", default: "1280x800" },
    local: { type: "boolean", default: false },
    json: { type: "boolean", default: false },
  },
});

const file = positionals[0];
if (!file) {
  console.error(
    "usage: harness:render <file.tsx> [--out shot.png] [--dark] [--viewport WxH] [--local] [--json]",
  );
  process.exit(2);
}
const [w, h] = values.viewport.split("x").map(Number);
const cwd = process.env.INIT_CWD ?? process.cwd();
const result = await render(
  {
    tsx: readFileSync(resolve(cwd, file), "utf8"),
    viewport: { w: w ?? 1280, h: h ?? 800 },
    colorScheme: values.dark ? "dark" : "light",
  },
  { mode: values.local ? "local" : "docker" },
);
const { screenshot, dom, ...rest } = result;
if (screenshot && values.out) writeFileSync(resolve(cwd, values.out), screenshot);
if (values.json) {
  console.log(JSON.stringify({ ...rest, domLength: dom?.length ?? 0 }, null, 2));
} else {
  console.log(
    [
      `status ${result.status}  mounted ${result.mounted}  ${result.timings.totalMs}ms (build ${result.timings.buildMs ?? "-"}ms, browser ${result.timings.browserMs ?? "-"}ms)`,
      result.error ? `error: ${result.error}` : "",
      ...result.buildErrors.map((e) => `build: ${e}`),
      ...result.pageErrors.map((e) => `pageerror: ${e.message}`),
      ...result.console.map((c) => `console.${c.type}: ${c.text}`),
      ...result.blockedRequests.map((b) => `blocked (${b.blockedBy}): ${b.url}`),
      screenshot && values.out ? `screenshot → ${values.out}` : "",
      `env: ${JSON.stringify(result.env)}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}
process.exit(result.status === "ok" ? 0 : 1);
