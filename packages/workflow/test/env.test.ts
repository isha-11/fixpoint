import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadEnvFiles, parseEnvContent } from "../src/env.js";

describe("parseEnvContent", () => {
  it("parses standard KEY=VALUE lines and ignores comments and blank lines", () => {
    const content = [
      "# Top-level comment",
      "",
      "   # Indented comment",
      "GEMINI_API_KEY=secret-key",
      "GROQ_API_KEY = spaced-key ",
      "",
      "EMPTY_VALUE=",
    ].join("\n");

    expect(parseEnvContent(content)).toEqual({
      GEMINI_API_KEY: "secret-key",
      GROQ_API_KEY: "spaced-key",
      EMPTY_VALUE: "",
    });
  });

  it("supports optional export prefix and CRLF line endings", () => {
    const content = "\uFEFFexport FOO=bar\r\nexport   BAZ=qux\r\nPLAIN=123\r\n";

    expect(parseEnvContent(content)).toEqual({
      FOO: "bar",
      BAZ: "qux",
      PLAIN: "123",
    });
  });

  it("strips matching single and double quotes and preserves # inside quotes", () => {
    const content = [
      'DOUBLE="hello # world"',
      'DOUBLE_WITH_TRAILING="hello" # trailing comment',
      'DOUBLE_ESCAPED="line1\\nline2\\t\\"quoted\\"\\\\end"',
      "SINGLE='single # value'",
      "SINGLE_WITH_TRAILING='literal\\nvalue' # comment",
    ].join("\n");

    expect(parseEnvContent(content)).toEqual({
      DOUBLE: "hello # world",
      DOUBLE_WITH_TRAILING: "hello",
      DOUBLE_ESCAPED: 'line1\nline2\t"quoted"\\end',
      SINGLE: "single # value",
      SINGLE_WITH_TRAILING: "literal\\nvalue",
    });
  });

  it("handles inline # comments for unquoted values", () => {
    const content = [
      "KEY_ONE=value # inline comment",
      "KEY_TWO=value#no-space-comment",
      "KEY_THREE=# just a comment",
    ].join("\n");

    expect(parseEnvContent(content)).toEqual({
      KEY_ONE: "value",
      KEY_TWO: "value",
      KEY_THREE: "",
    });
  });

  it("preserves = characters inside values", () => {
    const content = [
      "BASE64_TOKEN=abc123==",
      'CONNECTION="host=localhost;port=5432"',
      "QUERY=a=1&b=2",
    ].join("\n");

    expect(parseEnvContent(content)).toEqual({
      BASE64_TOKEN: "abc123==",
      CONNECTION: "host=localhost;port=5432",
      QUERY: "a=1&b=2",
    });
  });
});

describe("loadEnvFiles", () => {
  const tempDirs: string[] = [];

  function makeTempDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "fixpoint-env-test-"));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it("loads .env.local with higher precedence than .env", () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, ".env"), "SHARED=from-env\nONLY_ENV=env-value\n", "utf8");
    writeFileSync(join(dir, ".env.local"), "SHARED=from-local\nONLY_LOCAL=local-value\n", "utf8");

    const env: Record<string, string | undefined> = {};
    const loaded = loadEnvFiles({ cwd: dir, env });

    expect(loaded).toEqual([join(dir, ".env.local"), join(dir, ".env")]);
    expect(env).toEqual({
      SHARED: "from-local",
      ONLY_LOCAL: "local-value",
      ONLY_ENV: "env-value",
    });
  });

  it("never overwrites already-set variables in env", () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, ".env"), "EXISTING=from-env\nEMPTY_EXISTING=from-env\nNEW=from-env\n");
    writeFileSync(
      join(dir, ".env.local"),
      "EXISTING=from-local\nEMPTY_EXISTING=from-local\nLOCAL_NEW=from-local\n",
    );

    const env: Record<string, string | undefined> = {
      EXISTING: "from-shell",
      EMPTY_EXISTING: "",
      UNSET_KEY: undefined,
    };

    loadEnvFiles({ cwd: dir, env });

    expect(env).toEqual({
      EXISTING: "from-shell",
      EMPTY_EXISTING: "",
      UNSET_KEY: undefined,
      LOCAL_NEW: "from-local",
      NEW: "from-env",
    });
  });

  it("silently skips missing files and returns only loaded paths", () => {
    const dir = makeTempDir();
    const env: Record<string, string | undefined> = {};

    expect(loadEnvFiles({ cwd: dir, env })).toEqual([]);
    expect(env).toEqual({});

    writeFileSync(join(dir, ".env"), "ONLY_DOT_ENV=1\n", "utf8");
    const loaded = loadEnvFiles({ cwd: dir, env });

    expect(loaded).toEqual([join(dir, ".env")]);
    expect(env).toEqual({ ONLY_DOT_ENV: "1" });
  });

  it("supports custom files list", () => {
    const dir = makeTempDir();
    writeFileSync(join(dir, ".env.custom"), "CUSTOM_KEY=42\n", "utf8");

    const env: Record<string, string | undefined> = {};
    const loaded = loadEnvFiles({ cwd: dir, env, files: [".env.missing", ".env.custom"] });

    expect(loaded).toEqual([join(dir, ".env.custom")]);
    expect(env).toEqual({ CUSTOM_KEY: "42" });
  });
});
