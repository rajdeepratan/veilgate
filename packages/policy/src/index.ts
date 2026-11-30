/**
 * veilgate-policy — compliance presets and a declarative policy loader for
 * veilgate.
 *
 * Presets are documented, tunable starting points — not certified compliance. Benchmark the
 * thresholds against your own domain data before enabling blocking modes.
 */
export const VERSION = "0.1.0";

export { PRESETS, getPreset } from "./presets.js";
export type { PresetName } from "./presets.js";
export { validatePolicy, PolicyValidationError } from "./validate.js";
export { loadPolicy, definePolicy } from "./load.js";
export type { LoadOptions } from "./load.js";
