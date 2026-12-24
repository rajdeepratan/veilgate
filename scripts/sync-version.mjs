// Rewrites each package's exported VERSION constant from its package.json.
// Runs after `changeset version`, which bumps package.json but not the source.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const pattern = /export const VERSION = "[^"]*";/;

// The same two folders as pnpm-workspace.yaml, so a new package needs no change here.
const dirs = ["packages", "apps"].flatMap((group) =>
  readdirSync(new URL(group, root), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${group}/${entry.name}`),
);

for (const dir of dirs) {
  const { version } = JSON.parse(readFileSync(new URL(`${dir}/package.json`, root), "utf8"));
  const file = new URL(`${dir}/src/index.ts`, root);
  const source = readFileSync(file, "utf8");
  if (!pattern.test(source)) throw new Error(`no VERSION constant in ${dir}/src/index.ts`);
  writeFileSync(file, source.replace(pattern, `export const VERSION = "${version}";`));
}
