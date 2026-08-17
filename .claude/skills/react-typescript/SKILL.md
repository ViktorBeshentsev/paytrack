---
name: react-typescript
description: React + TypeScript conventions for the Paytrack frontend (apps/web) — feature-folder layout, TanStack Query hooks, React Hook Form + Zod validation, the shared API client. Use this whenever writing or reviewing any component, hook, or page under apps/web, or when the user asks to add a frontend feature, form, or data-fetching hook — even if they don't mention React by name.
---

# React + TypeScript (apps/web)

Vite + React 19 + TypeScript. No Next.js, no server components — this is a plain SPA behind React Router.

## Feature-folder layout

New frontend work lives under `apps/web/src/features/<feature>/`:
```
features/<feature>/
├── hooks/        - TanStack Query hooks (one per operation)
├── components/   - forms, cards, tables specific to this feature
├── pages/        - route-level components
└── types.ts      - local types not shared with the backend
```
See `apps/web/src/features/subscriptions/` for the canonical example (CRUD + list/detail/new pages). Don't put feature-specific code in `src/components/` — that directory is for cross-feature primitives only (`src/components/ui/`, `src/components/layout/`).

## Data fetching: TanStack Query hooks

One hook per operation, thin wrapper around the shared `apiClient` (`apps/web/src/lib/api-client.ts` — plain `fetch`, `credentials: 'include'`, JSON parsing, typed `ApiError`). Pattern (see `apps/web/src/features/subscriptions/hooks/useSubscriptions.ts` and `useCreateSubscription.ts`):

```ts
export function useSubscriptions(filters: SubscriptionFilters) {
  return useQuery({
    queryKey: ['subscriptions', filters],
    queryFn: () => apiClient.get('/api/subscriptions', { params: filters }),
  });
}

export function useCreateSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateSubscriptionInput) => apiClient.post('/api/subscriptions', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subscriptions'] }),
  });
}
```
Invalidate the relevant query key(s) on mutation success rather than manually patching cache state. For data that needs polling (e.g. `apps/web/src/features/notifications/hooks/useNotifications.ts`), use `refetchInterval` — not a WebSocket, this app doesn't have one.

## Forms: React Hook Form + Zod

Every form validates against a schema imported from `@paytrack/shared-schemas`, never a locally redefined shape — see `apps/web/src/features/subscriptions/components/SubscriptionForm.tsx`:
```ts
import { createSubscriptionSchema } from '@paytrack/shared-schemas';
const form = useForm<CreateSubscriptionInput>({ resolver: zodResolver(createSubscriptionSchema) });
```
If a field needs frontend-only validation (not enforced server-side), that's a signal the schema belongs in `packages/shared-schemas` instead, not that it's fine to duplicate locally.

## General TypeScript practices

- Prefer inferring types from Zod schemas (`z.infer<typeof schema>`) over hand-writing parallel interfaces that can drift.
- Keep components small and colocated with their feature; don't reach for global state management — TanStack Query's cache is the source of truth for server state, local `useState` for ephemeral UI state.
- No `any` — if a shape is genuinely unknown, model it with `unknown` and narrow.
