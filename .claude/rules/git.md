---
name: git
description: Branching, commits, and secret hygiene for this repo
generated_by: slashforge@5.3.1
generated_at: 2026-11-28T19:29:14Z
---

This repo is **not yet a git repository** (it was scaffolded as plain files). Before any
branch/PR work, `git init` it and make an initial commit. Once it is a git repo, the rules below apply.

## Branching

- Branch names: `feat/<short-description>` for features, `fix/<short-description>` for fixes,
  `chore/<short-description>` for tooling/docs. Kebab-case, no spaces.
- **Always ask which branch to create from** before starting work — never assume `main`.
- After the user names the base branch, fetch the latest remote state; if the base is behind its
  remote, warn and ask whether to pull before branching.
- Never commit directly to `main` / `master` / `production`.

## Commits

- Clear, descriptive messages; reference a related issue where relevant.
- The monorepo has no git history yet — keep the first real history clean (one logical change per commit).

## Secrets — never commit

- Never commit `.env`, API keys, tokens, or credentials. `.env.example` (committed) documents the
  shape; `.env` is gitignored.
- `TYPESAFE_API_KEY` (and any `--backend` LLM keys) are read from the environment, never hardcoded.
- `.slashforge/` and `graphify-out/` are machine-local — gitignore them.
- If a sensitive file is staged accidentally, unstage it and add it to `.gitignore` before committing.
