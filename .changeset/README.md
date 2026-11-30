# Changesets

This repo uses [Changesets](https://github.com/changesets/changesets) to version the packages and
generate changelogs.

## Adding a changeset

When you make a change that should ship in a release, add a changeset:

```bash
pnpm changeset
```

Pick the bump type (patch / minor / major) and write a short, user-facing summary. This creates a
markdown file under `.changeset/` — **commit it with your change.** The six packages are versioned
in **lockstep** (`fixed`), so one changeset bumps them all to the same version.

## How a release happens

On merge to `main`, the Changesets GitHub Action opens a **"Version Packages"** PR that consumes the
pending changesets — bumping versions and writing each package's `CHANGELOG.md`. Merging that PR
publishes the packages to npm (with provenance) and creates the git tags + GitHub releases.

No manual tagging required.
