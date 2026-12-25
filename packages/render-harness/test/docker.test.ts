import { describe, expect, it } from "vitest";
import { dockerRunArgs, parseResultLine } from "../src/docker.js";
import { RESULT_MARKER, type RenderResult } from "../src/types.js";

const flagValue = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

describe("dockerRunArgs", () => {
  const args = dockerRunArgs("img:1", "fixpoint-render-x");

  it("isolates the render (ADR 0006)", () => {
    expect(flagValue(args, "--network")).toBe("none");
    expect(args).toContain("--read-only");
    expect(flagValue(args, "--memory")).toBe("1g");
    expect(flagValue(args, "--memory-swap")).toBe("1g");
    expect(flagValue(args, "--cap-drop")).toBe("ALL");
    expect(flagValue(args, "--security-opt")).toBe("no-new-privileges");
    expect(flagValue(args, "--user")).toBe("pwuser");
    expect(flagValue(args, "--tmpfs")).toMatch(/^\/tmp:rw,nosuid,nodev,size=/);
    expect(args).toContain("--rm");
    expect(args.at(-1)).toBe("img:1");
  });

  it("puts an entrypoint override before the image", () => {
    const probe = dockerRunArgs("img:1", "n", { entrypoint: "node", args: ["-e", "1"] });
    expect(probe.slice(probe.indexOf("--entrypoint"))).toEqual([
      "--entrypoint",
      "node",
      "img:1",
      "-e",
      "1",
    ]);
    expect(flagValue(probe, "--network")).toBe("none");
  });
});

describe("parseResultLine", () => {
  const result: RenderResult = {
    status: "ok",
    mounted: true,
    buildErrors: [],
    console: [],
    pageErrors: [],
    blockedRequests: [],
    viewport: { w: 1280, h: 800 },
    colorScheme: "light",
    timings: { totalMs: 1 },
    env: {
      harnessVersion: "0.2.0",
      mode: "docker",
      node: "v26",
      platform: "linux-x64",
      playwright: "1.65.2",
    },
  };

  it("takes the last framed line and ignores other output", () => {
    const stdout = `noise\n${RESULT_MARKER}${JSON.stringify({ ...result, status: "timeout" })}\n${RESULT_MARKER}${JSON.stringify(result)}\n`;
    expect(parseResultLine(stdout)?.status).toBe("ok");
  });

  it("returns undefined without a result line and throws on a malformed one", () => {
    expect(parseResultLine("nothing here")).toBeUndefined();
    expect(() => parseResultLine(`${RESULT_MARKER}{"status":"ok"}`)).toThrow();
  });
});
