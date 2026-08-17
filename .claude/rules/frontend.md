# Frontend Rules

- Frontend uses React + TypeScript + Vite (`apps/web`).
- Use TanStack Query for server state.
- Do not introduce Redux or another global state library unless explicitly requested.
- Use React Hook Form + Zod for forms.
- Use the existing hand-written shadcn-style primitives in `apps/web/src/components/ui/` where appropriate — check there before adding a new one.
- Use Tailwind CSS for styling.
- Keep business logic outside React components — put it in hooks/services, not JSX.
- API communication must go through a dedicated TanStack Query hook (see the `react-typescript` skill).
- Do not call `fetch` directly from arbitrary components.
- Components should remain small and focused.
- Prefer composition over deeply configurable components.
- Every user-facing async operation must handle loading, error and empty states (see the `ui-ux` skill).
- UI must be responsive.
- UI must support keyboard navigation and basic accessibility.
- New protected pages render inside `AppShell` (`apps/web/src/components/layout/AppShell.tsx`) — no duplicated header markup.
