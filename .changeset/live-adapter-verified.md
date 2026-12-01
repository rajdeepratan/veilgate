---
"veilgate": patch
---

Rewrite and verify the live Jev adapter against the real `@typesafe-ai/sdk` v0.7 API — `TypeSafeClient`, a `noul()` / `score()` question map, and nested answer parsing. It is now type-checked against the SDK and covered by an integration test against the real API, so `mode: "live"` works in production without injecting a client. Also corrects `DEFAULT_JEV_CONFIG.baseUrl` to the API root (the SDK appends its own path).
