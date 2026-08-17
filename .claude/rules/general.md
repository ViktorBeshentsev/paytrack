# General Development Rules

- Use TypeScript everywhere.
- Use strict TypeScript configuration (see `packages/tsconfig`).
- Prefer simple, readable solutions over clever abstractions.
- Do not introduce new dependencies unless there is a clear reason.
- Reuse existing utilities, components and patterns before creating new ones — check the relevant `.claude/skills/*.md` file first.
- Do not refactor unrelated code while implementing a feature.
- Keep changes focused on the requested task.
- Do not use `any`.
- Do not suppress TypeScript or ESLint errors without a documented reason.
- Remove unused imports, variables and dead code.
- Do not leave debug code or `console.log` statements.
- Do not add TODO comments unless they represent a real future task.
- Never commit secrets, API keys or credentials.
- Update `README.md` in the same change whenever it adds/changes a user-facing feature, script/command, setup step, or dependency — don't let it drift out of sync with the codebase.
