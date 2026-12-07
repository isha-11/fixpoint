/**
 * Build the render-harness image: `pnpm harness:image`.
 * Uses `$FIXPOINT_DOCKER` (or `docker`) and tags `$FIXPOINT_RENDER_IMAGE` (or the default).
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { dockerBin, dockerImage } from "../docker.js";
import { PACKAGE_DIR } from "../profile.js";

const repoRoot = join(PACKAGE_DIR, "..", "..");
const image = dockerImage();
const bin = dockerBin();
const args = ["build", "-f", join(PACKAGE_DIR, "docker", "Dockerfile"), "-t", image, repoRoot];
console.error(`$ ${bin} ${args.join(" ")}`);
const r = spawnSync(bin, args, { stdio: "inherit" });
if (r.error) {
  console.error(
    `cannot run ${bin}: ${r.error.message} (set FIXPOINT_DOCKER to the docker CLI path)`,
  );
  process.exit(1);
}
if (r.status !== 0) process.exit(r.status ?? 1);
const id = spawnSync(bin, ["image", "inspect", "--format", "{{.Id}}", image], { encoding: "utf8" });
console.error(`built ${image} ${id.stdout.trim()}`);
