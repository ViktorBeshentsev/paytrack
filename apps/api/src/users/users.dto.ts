import { updateUserSchema } from "@paytrack/shared-schemas";
import { createZodDto } from "nestjs-zod";

export class UpdateUserDto extends createZodDto(updateUserSchema) {}
