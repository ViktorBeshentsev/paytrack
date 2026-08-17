import {
  createSubscriptionSchema,
  listSubscriptionsQuerySchema,
  updateSubscriptionSchema,
} from "@paytrack/shared-schemas";
import { createZodDto } from "nestjs-zod";

export class CreateSubscriptionDto extends createZodDto(createSubscriptionSchema) {}

export class UpdateSubscriptionDto extends createZodDto(updateSubscriptionSchema) {}

export class ListSubscriptionsQueryDto extends createZodDto(listSubscriptionsQuerySchema) {}
