import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const DEFAULT_ENV_FILES: readonly string[] = [".env.local", ".env"];

export interface LoadEnvFilesOptions {
  cwd?: string;
  env?: Record<string, string | undefined>;
  files?: readonly string[];
}

function unescapeDoubleQuoted(value: string): string {
  return value.replace(/\\([nrt"\\])/g, (_match, ch: string) => {
    switch (ch) {
      case "n":
        return "\n";
      case "r":
        return "\r";
      case "t":
        return "\t";
      case '"':
        return '"';
      case "\\":
        return "\\";
      default:
        return ch;
    }
  });
}

function parseValue(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return "";
  }

  if (trimmed.startsWith('"')) {
    let end = -1;
    for (let i = 1; i < trimmed.length; i += 1) {
      if (trimmed[i] === "\\" && i + 1 < trimmed.length) {
        i += 1;
        continue;
      }
      if (trimmed[i] === '"') {
        end = i;
        break;
      }
    }
    if (end !== -1) {
      const trailing = trimmed.slice(end + 1).trim();
      if (trailing.length === 0 || trailing.startsWith("#")) {
        return unescapeDoubleQuoted(trimmed.slice(1, end));
      }
    }
  }

  if (trimmed.startsWith("'")) {
    const end = trimmed.indexOf("'", 1);
    if (end !== -1) {
      const trailing = trimmed.slice(end + 1).trim();
      if (trailing.length === 0 || trailing.startsWith("#")) {
        return trimmed.slice(1, end);
      }
    }
  }

  const commentIndex = trimmed.indexOf("#");
  const withoutComment = commentIndex === -1 ? trimmed : trimmed.slice(0, commentIndex);
  return withoutComment.trim();
}

export function parseEnvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const normalized = content.replace(/^\uFEFF/, "");

  for (const line of normalized.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) {
      continue;
    }

    const withoutExport = trimmed.replace(/^export\s+/, "");
    const eqIndex = withoutExport.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }

    const key = withoutExport.slice(0, eqIndex).trim();
    if (key.length === 0 || /\s/.test(key)) {
      continue;
    }

    const rawValue = withoutExport.slice(eqIndex + 1);
    result[key] = parseValue(rawValue);
  }

  return result;
}

function isEnoent(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

export function loadEnvFiles(opts?: LoadEnvFilesOptions): string[] {
  const cwd = opts?.cwd ?? process.env.INIT_CWD ?? process.cwd();
  const env = opts?.env ?? process.env;
  const files = opts?.files ?? DEFAULT_ENV_FILES;

  const loaded: string[] = [];

  for (const file of files) {
    const filePath = resolve(cwd, file);
    let content: string;
    try {
      content = readFileSync(filePath, "utf8");
    } catch (error) {
      if (isEnoent(error)) {
        continue;
      }
      throw error;
    }

    const parsed = parseEnvContent(content);
    for (const [key, value] of Object.entries(parsed)) {
      if (env[key] === undefined) {
        env[key] = value;
      }
    }
    loaded.push(filePath);
  }

  return loaded;
}
