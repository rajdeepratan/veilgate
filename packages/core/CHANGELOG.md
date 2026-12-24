# veilgate

## 0.1.2

### Patch Changes

- [#31](https://github.com/rajdeepratan/veilgate/pull/31) [`919f624`](https://github.com/rajdeepratan/veilgate/commit/919f624c5dfba20056b7a8c2049048c6007b1d72) Thanks [@rajdeepratan](https://github.com/rajdeepratan)! - The exported `VERSION` constant now matches the package version. It previously stayed at `0.1.0`.

## 0.1.1

### Patch Changes

- [#23](https://github.com/rajdeepratan/veilgate/pull/23) [`8642c61`](https://github.com/rajdeepratan/veilgate/commit/8642c61e2a7ed39cc38c36fcde92710c81f593c9) Thanks [@rajdeepratan](https://github.com/rajdeepratan)! - Rewrite and verify the live Jev adapter against the real `@typesafe-ai/sdk` v0.7 API — `TypeSafeClient`, a `noul()` / `score()` question map, and nested answer parsing. It is now type-checked against the SDK and covered by an integration test against the real API, so `mode: "live"` works in production without injecting a client. Also corrects `DEFAULT_JEV_CONFIG.baseUrl` to the API root (the SDK appends its own path).
