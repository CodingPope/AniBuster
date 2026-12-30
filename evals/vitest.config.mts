import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Separate from the unit tests, because evals call the real AI and cost money. */
export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "") } },
  test: {
    include: ["evals/*.eval.ts"],
    setupFiles: ["evals/setup.ts"],
    testTimeout: 5 * 60_000,
    disableConsoleIntercept: true,
  },
});
