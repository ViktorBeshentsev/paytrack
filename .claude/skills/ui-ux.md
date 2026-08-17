---
name: ui-ux
description: UI/UX conventions for the Paytrack frontend — the hand-written shadcn-style component primitives, Tailwind usage, loading/empty/error states, and when to load the separate dataviz skill for charts. Use this whenever writing or styling any UI component, page layout, or dashboard/chart, or when the user asks about look-and-feel, styling, or "make this page nicer" — even if they don't mention a specific component library.
---

# UI/UX (apps/web)

## Component primitives

`apps/web/src/components/ui/` contains **hand-written**, shadcn-style primitives (`button.tsx`, `input.tsx`, `card.tsx`, `select.tsx`, `popover.tsx`) — there is no Radix UI dependency in this project. Before adding a new UI primitive, check this directory first; if something close already exists, extend or restyle it rather than pulling in a new dependency or writing a one-off component. New primitives should match the existing minimal style (small, composable, `className` passthrough via `cn()`-style merging) rather than introducing a different pattern.

`apps/web/components.json` exists so the real `npx shadcn@latest add <component>` CLI can be run later to replace a hand-written primitive with the upstream one if desired — this hasn't been done yet, the hand-written versions are intentional stand-ins, not a hack to rip out on sight.

## Tailwind

Utility-first Tailwind classes directly in JSX; no CSS modules, no styled-components. Keep class lists readable — extract a primitive component (see above) rather than repeating a long class string across multiple call sites.

## Loading / empty / error states

Every data-driven card or list must handle three states, not just the happy path:
- **Loading**: don't show `$0.00` or an empty table while a query is in flight — check `isLoading`.
- **Empty**: e.g. Subscriptions list shows "No subscriptions yet. Add your first one." rather than a bare empty table; Dashboard shows "No active subscriptions yet." / "No renewals in this window." per card.
- **Error**: `isError` must render a visible error state, not silently fall back to a zeroed/empty-looking UI — this was a real gap fixed on the Dashboard cards and `NotificationsBell`/`NotificationsList` (a query error used to render as if there were simply no data, which is misleading).

## Charts: load the `dataviz` skill first

**Before writing any chart, graph, or dashboard visualization component**, load the `dataviz` skill — this is a hard requirement, not optional polish, and was followed for every chart in `apps/web/src/features/dashboard/components/` (e.g. spend-over-time uses a single-hue trend line since it's one series; spend-by-category uses a sequential single-hue bar chart, not a categorical/pie one, since it's a magnitude comparison rather than a "which slice is bigger" question). Don't improvise chart colors or forms from scratch.

## Native browser dialogs

The delete-subscription flow uses a native `window.confirm()` — intentional, not a placeholder to replace with a custom modal unless there's a real reason (Playwright handles it fine via `page.on('dialog', ...)`; a hand-rolled confirm modal would be more code for the same UX here).
