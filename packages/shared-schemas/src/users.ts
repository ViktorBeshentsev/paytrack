import { z } from "zod";
import { currencySchema } from "./currencies";

/** `PATCH /api/users/me` body — currently just the base currency preference. */
export const updateUserSchema = z.object({
  baseCurrency: currencySchema,
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
