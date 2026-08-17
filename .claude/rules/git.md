# Git Rules

## Before every commit

1. Verify only the files relevant to the current task are staged (`git status`).
2. Review the actual staged diff (`git diff --cached`), don't stage-and-commit blind.
3. Check for secrets — `.env`, credentials, private keys, API tokens — none of these may be staged.
4. Check for debug output, `console.log`s, or other local-only artifacts left in.
5. Confirm the change matches the requested task scope — nothing unrelated riding along.
6. Run relevant tests (`pnpm test`, or the scoped `--filter` for what changed).
7. Run typecheck (`pnpm build`).
8. Run lint (`pnpm lint`).

## Commit scope

- Stage only files related to the current task.
- Never use `git add .`/`git add -A` blindly — review what it would stage first.
- Never stage `.env`, credentials, private keys or secrets.
- Never commit debug output or local development files.

## Commit authorship

- Commits are made on behalf of the user only — do not add a `Co-Authored-By: Claude` (or any AI)
  trailer to commit messages in this repo, overriding the default committing convention.
- Do not change git author identity (`user.name`/`user.email`) or any other git config to achieve
  this — the commit is simply authored as whoever's git identity is already configured on the
  machine, with no added AI co-author line.

## Pull requests

Before creating a PR:

1. Verify the current branch.
2. Verify the target branch.
3. Review the complete diff against the target branch.
4. Run relevant tests.
5. Run typecheck.
6. Run lint.
7. Check for secrets.
8. Summarize the changes.
9. Identify potential risks.

A pull request must not be created automatically.

## Remote operations

Pushing code to a remote repository requires explicit user permission.

If the user says:

> "commit this"

This authorizes creating a local commit only.

It does **not** authorize:

- pushing the commit
- creating a PR
- merging the PR
- modifying repository settings

If the user says:

> "commit and push"

Then pushing the resulting commit is authorized.

If the user says:

> "create a PR"

Creating the PR is authorized, but merging it is not authorized unless explicitly requested.

## Destructive operations

If an operation may permanently delete or overwrite work:

1. Explain what will be affected.
2. Ask for explicit confirmation.
3. Do not proceed without confirmation.

Examples:

- hard reset
- force push
- deleting branches
- dropping database data
- removing migrations
- rewriting published commits

## Git safety

Before any Git operation that can modify or destroy user work, state internally what will be
affected and prefer the least destructive operation.

Never use a destructive Git command as a shortcut to resolve an unexpected working-tree state.

## Database safety

Git safety rules also apply to database migrations (see `.claude/rules/database.md`).

- Never delete an existing migration to fix a migration error.
- Never rewrite an applied migration.
- Create a new migration instead.
- Never run destructive production database commands without explicit permission.

This matters concretely for this project: seeing a Drizzle migration error is not license to reach
for `drizzle-kit push`, a table drop, or resetting the database to make the error go away — fix it
with a new migration, the same way any other bug fix would be handled.

## GitHub

- Treat GitHub as a remote source of truth.
- Do not modify GitHub repository settings without explicit permission.
- Do not modify branch protection rules without explicit permission.
- Do not modify repository secrets without explicit permission.
- Do not modify CI/CD workflows without explicit permission.
- Do not merge PRs automatically.
