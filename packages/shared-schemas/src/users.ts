import { z } from "zod";
import { currencySchema } from "./currencies";
import { localeSchema } from "./locales";

/**
 * `PATCH /api/users/me` body. `image` is a base64 data URI (or `null` to
 * remove the avatar) — capped at ~2,000,000 chars (roughly ~1MB of binary
 * image data once base64-decoded) since it's stored directly in the
 * `user.image` text column, no blob storage in this project.
 */
export const updateUserSchema = z
  .object({
    baseCurrency: currencySchema.optional(),
    image: z.string().max(2_000_000).nullable().optional(),
    monthlyBudget: z
      .number()
      .positive("monthlyBudget must be greater than 0")
      .nullable()
      .optional(),
    language: localeSchema.optional(),
  })
  .refine(
    (data) =>
      data.baseCurrency !== undefined ||
      data.image !== undefined ||
      data.monthlyBudget !== undefined ||
      data.language !== undefined,
    {
      message: "At least one of baseCurrency, image, monthlyBudget or language must be provided",
    },
  );
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** `GET /api/users/me` response. */
export interface UserProfile {
  name: string;
  email: string;
  image: string | null;
  createdAt: string;
  baseCurrency: string;
  monthlyBudget: number | null;
  language: string;
  estimatedTotalSpent: number;
  activeSubscriptionCount: number;
}
