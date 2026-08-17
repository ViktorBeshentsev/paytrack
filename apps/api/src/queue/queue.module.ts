import { Global, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";

export const REDIS_CLIENT = Symbol("REDIS_CLIENT");

/**
 * Global BullMQ root registration: one Redis connection shared by every
 * feature module's queues/workers. Feature modules register their own
 * queues via `BullModule.registerQueue(...)` and don't need to know about
 * the connection details.
 *
 * Also exposes a plain `ioredis` client (`REDIS_CLIENT`) for ad-hoc caching
 * (e.g. `FxRatesService`'s rate cache) that isn't tied to a BullMQ queue.
 */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.get<string>("REDIS_URL"),
        },
      }),
    }),
  ],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new Redis(config.get<string>("REDIS_URL")!),
    },
  ],
  exports: [BullModule, REDIS_CLIENT],
})
export class QueueModule {}
