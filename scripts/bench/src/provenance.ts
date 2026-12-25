import { execFileSync } from "node:child_process";
import { dockerBin, dockerImage } from "@fixpoint/render-harness";
import { REPO_ROOT } from "./paths.js";

export interface RunProvenance {
  gitCommit: string;
  gitDirty: boolean;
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

export function collectGitProvenance(): { gitCommit: string; gitDirty: boolean } {
  try {
    const gitCommit = gitOutput(["rev-parse", "HEAD"]);
    const gitDirty = gitOutput(["status", "--porcelain"]).length > 0;
    return { gitCommit, gitDirty };
  } catch {
    return { gitCommit: "unknown", gitDirty: true };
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
