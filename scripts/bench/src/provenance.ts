import { execFileSync } from "node:child_process";
import { dockerBin, dockerImage } from "@fixpoint/render-harness";
import { REPO_ROOT } from "./paths.js";

export interface RunProvenance {
  gitCommit: string;
  gitDirty: boolean;
  gitDirtyFiles: string[];
  dockerImage: string | null;
  dockerImageDigest: string | null;
}

function gitOutput(args: string[]): string {
  return execFileSync("git", args, {
    cwd: REPO_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** Parse `git status --porcelain` paths, including rename targets. */
export function parseGitPorcelain(output: string): string[] {
  if (output.trim().length === 0) return [];
  const files: string[] = [];
  for (const raw of output.split(/\r?\n/)) {
    if (raw.length < 4) continue;
    const rest = raw.slice(3);
    const arrow = rest.indexOf(" -> ");
    files.push(arrow >= 0 ? rest.slice(arrow + 4) : rest);
  }
  return files;
}

export function collectGitProvenance(): {
  gitCommit: string;
  gitDirty: boolean;
  gitDirtyFiles: string[];
} {
  try {
    const gitCommit = gitOutput(["rev-parse", "HEAD"]);
    const porcelain = gitOutput(["status", "--porcelain"]);
    const gitDirtyFiles = parseGitPorcelain(porcelain);
    return { gitCommit, gitDirty: gitDirtyFiles.length > 0, gitDirtyFiles };
  } catch {
    return { gitCommit: "unknown", gitDirty: true, gitDirtyFiles: [] };
  }
}

export function collectDockerProvenance(renderMode: "docker" | "local"): {
  dockerImage: string | null;
  dockerImageDigest: string | null;
} {
  if (renderMode !== "docker") {
    return { dockerImage: null, dockerImageDigest: null };
  }
  const image = dockerImage();
  try {
    const digest = execFileSync(dockerBin(), ["image", "inspect", "--format", "{{.Id}}", image], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    return { dockerImage: image, dockerImageDigest: digest.length > 0 ? digest : null };
  } catch {
    return { dockerImage: image, dockerImageDigest: null };
  }
}

export function collectRunProvenance(renderMode: "docker" | "local"): RunProvenance {
  return {
    ...collectGitProvenance(),
    ...collectDockerProvenance(renderMode),
  };
}

/** Docker-mode runs must record a readable image digest before any model call. */
export function requireDockerDigest(
  renderMode: "docker" | "local",
  digest: string | null | undefined,
): void {
  if (renderMode !== "docker") return;
  if (digest === null || digest === undefined || digest.trim().length === 0) {
    throw new Error(
      "Docker image digest could not be read. Refusing to start a Docker-mode run before any model call.",
    );
  }
}
