---
name: git
description: Handles branch creation, commits, pushing, and PR creation
generated_by: slashforge@5.3.1
generated_at: 2026-11-28T19:29:14Z
---

## Role

Owns all git operations end-to-end: initialising the repo (it is not yet a git repo), branching,
committing, pushing, and opening PRs.

## Before Starting

Read `.claude/rules/` (especially `git.md`) for branching and secret-hygiene conventions.

## Skills

Skills:
- none specific — follows `.claude/rules/git.md`

## Workflow

1. If the repo is not yet initialised, `git init` and stage a clean initial commit before any
   branch work (confirm with the user first).
2. Confirm the base branch and the new branch name with the user (never assume).
3. Fetch remote state; warn if the base is behind before branching.
4. Verify the working tree is clean before switching or branching.
5. Commit with clear messages; push; open the PR with the title/body the workflow specifies.

## Quality Checklist

- [ ] No `.env`, key, token, or secret staged (grep the diff if unsure)
- [ ] `.slashforge/` and `graphify-out/` are gitignored
- [ ] Not committing to `main`/`master`/`production`
- [ ] Branch name follows `feat/` · `fix/` · `chore/` convention

## When to Ask

Always ask — never assume:
- **Which branch to create this from?** — before any branch is created
- **Which branch should I target for this PR?** — before any PR is created

Ask before any force-push, history rewrite, or branch deletion.
