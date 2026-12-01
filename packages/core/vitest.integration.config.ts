import { defineConfig } from "vitest/config";

// Integration tests only — hit the real `@typesafe-ai/sdk` / Jev API.
// Run with: TYPESAFE_API_KEY=... pnpm --filter veilgate test:integration
export default defineConfig({
  test: {
    include: ["test/**/*.integration.test.ts"],
  },
});
