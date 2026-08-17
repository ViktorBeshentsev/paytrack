import { z } from "zod";
import { subscriptionCategorySchema, type SubscriptionCategory } from "./subscriptions";

export const searchKnownServicesQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
});
export type SearchKnownServicesQuery = z.infer<typeof searchKnownServicesQuerySchema>;

export const createKnownServiceSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  category: subscriptionCategorySchema,
});
export type CreateKnownServiceInput = z.infer<typeof createKnownServiceSchema>;

export interface KnownService {
  id: string;
  name: string;
  domain: string | null;
  category: SubscriptionCategory;
}
