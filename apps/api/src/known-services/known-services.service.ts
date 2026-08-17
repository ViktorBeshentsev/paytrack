import { Inject, Injectable } from "@nestjs/common";
import type { CreateKnownServiceInput } from "@paytrack/shared-schemas";
import { ilike, sql } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { knownServices } from "../db/schema";

const SEARCH_LIMIT = 8;

@Injectable()
export class KnownServicesService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async search(q: string) {
    return this.db
      .select()
      .from(knownServices)
      .where(ilike(knownServices.name, `%${q}%`))
      .limit(SEARCH_LIMIT);
  }

  /**
   * Idempotent by name (case-insensitive): if a service with this name
   * already exists, return it instead of creating a duplicate — the
   * frontend's "add as a new service" affordance can be clicked again
   * without erroring.
   */
  async create(input: CreateKnownServiceInput) {
    const [existing] = await this.db
      .select()
      .from(knownServices)
      .where(sql`lower(${knownServices.name}) = lower(${input.name})`)
      .limit(1);

    if (existing) {
      return existing;
    }

    const [created] = await this.db
      .insert(knownServices)
      .values({ name: input.name, category: input.category })
      .returning();

    return created;
  }
}
