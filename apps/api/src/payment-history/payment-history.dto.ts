import { createPaymentSchema } from "@paytrack/shared-schemas";
import { createZodDto } from "nestjs-zod";

export class CreatePaymentDto extends createZodDto(createPaymentSchema) {}
