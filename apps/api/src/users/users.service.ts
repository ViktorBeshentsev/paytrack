import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { user } from "../db/schema";

@Injectable()
export class UsersService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async updateBaseCurrency(userId: string, baseCurrency: string) {
    const [updated] = await this.db
      .update(user)
      .set({ baseCurrency, updatedAt: new Date() })
      .where(eq(user.id, userId))
      .returning();

    return updated;
  }
}
