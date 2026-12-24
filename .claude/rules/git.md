---
name: git
description: Branching, commits, and secret hygiene for this repo
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

**GitHub Flow**: `main` is always releasable. Every change is a short-lived branch off it, merged
back through a pull request. Remote: `rajdeepratan/veilgate`.

## Branching

- Branch names: `feat/` for features, `fix/` for fixes, `chore/` for tooling, `docs/` for docs,
  `ci/` for workflows, each followed by a kebab-case short description.
- **Always ask which branch to create from** before starting work — never assume `main`.
- After the user names the base branch, fetch the latest remote state; if the base is behind its
  remote, warn and ask whether to pull before branching.
- Never commit directly to `main` / `master` / `production`.

## Commits

- `type(scope): summary`, as in the history (`fix(site): …`, `docs: …`). Reference a related issue
  where relevant. One logical change per commit.

## Releases — Changesets owns them

- A change to a published package needs a changeset (`pnpm changeset`) in the same PR.
- Pushing to `main` runs `.github/workflows/release.yml`: pending changesets open or update the
  "chore: version packages" PR. **Merging that PR publishes to npm**, tags and creates GitHub releases.
- The six packages are versioned together (`fixed` in `.changeset/config.json`). Never bump versions,
  tag, or publish by hand.

## Secrets — never commit

- Never commit `.env`, API keys, tokens, or credentials. `.env.example` (committed) documents the
  shape; `.env` is gitignored.
- `TYPESAFE_API_KEY` (and any `--backend` LLM keys) are read from the environment, never hardcoded.
- `.slashforge/` and `graphify-out/` are machine-local — gitignore them.
- If a sensitive file is staged accidentally, unstage it and add it to `.gitignore` before committing.
