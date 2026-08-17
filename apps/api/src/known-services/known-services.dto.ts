import {
  createKnownServiceSchema,
  searchKnownServicesQuerySchema,
} from "@paytrack/shared-schemas";
import { createZodDto } from "nestjs-zod";

export class SearchKnownServicesQueryDto extends createZodDto(searchKnownServicesQuerySchema) {}

export class CreateKnownServiceDto extends createZodDto(createKnownServiceSchema) {}
