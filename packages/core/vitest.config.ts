import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The default suite is hermetic. Integration tests that hit the real Jev API live in
    // *.integration.test.ts and run only via `pnpm test:integration` (needs TYPESAFE_API_KEY).
    include: ["test/**/*.test.ts"],
    exclude: ["test/**/*.integration.test.ts", "node_modules/**", "dist/**"],
  },
});
