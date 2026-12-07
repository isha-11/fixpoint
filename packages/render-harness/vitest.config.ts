import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // Browser-backed tests launch Chromium; run files one at a time to keep timings honest.
    fileParallelism: false,
  },
});
