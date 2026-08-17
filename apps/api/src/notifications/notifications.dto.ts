import { listNotificationsQuerySchema } from "@paytrack/shared-schemas";
import { createZodDto } from "nestjs-zod";

export class ListNotificationsQueryDto extends createZodDto(listNotificationsQuerySchema) {}
