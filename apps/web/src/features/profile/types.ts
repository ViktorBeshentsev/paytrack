/** Mirrors `GET /api/users/me`'s response (see `packages/shared-schemas/src/users.ts`). */
export interface UserProfile {
  name: string;
  email: string;
  image: string | null;
  createdAt: string;
  baseCurrency: string;
  monthlyBudget: number | null;
  estimatedTotalSpent: number;
  activeSubscriptionCount: number;
}
