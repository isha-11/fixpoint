/**
 * Container entrypoint: read one RenderJob (JSON) from stdin, render it, print one framed
 * RenderResult line to stdout. All other output goes to stderr.
 */
import { BUILD_TIMEOUT_MS, runJob } from "../run-job.js";
import { PROBE_TIMEOUT_MS, RESULT_MARKER, RenderJobSchema, type RenderResult } from "../types.js";

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** Resolves once the line is flushed: stdout is an async pipe, and exiting early truncates it. */
function emit(result: RenderResult): Promise<void> {
  return new Promise((resolve, reject) => {
    process.stdout.write(`${RESULT_MARKER}${JSON.stringify(result)}\n`, (err) =>
      err ? reject(err) : resolve(),
    );
  });
}

// Keep stdout clean for the result line.
console.log = console.error;
console.info = console.error;
console.warn = console.error;

const job = RenderJobSchema.parse(JSON.parse(await readStdin()));

// Backstop: the in-process deadlines should always win; this only fires if they do not.
const backstop = setTimeout(
  () => {
    process.stderr.write("render-harness: backstop timeout\n");
    process.exit(124);
  },
  BUILD_TIMEOUT_MS + job.timeoutMs + PROBE_TIMEOUT_MS + 15_000,
);
backstop.unref();

const result = await runJob(job, { mode: "docker" });
await emit(result);
process.exit(0);
