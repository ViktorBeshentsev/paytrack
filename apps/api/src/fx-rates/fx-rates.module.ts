import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { FX_RATE_REFRESH_QUEUE, FxRateRefreshProcessor } from "./fx-rate-refresh.processor";
import { FrankfurterClient } from "./frankfurter.client";
import { FxRatesController } from "./fx-rates.controller";
import { FxRatesService } from "./fx-rates.service";

@Module({
  imports: [BullModule.registerQueue({ name: FX_RATE_REFRESH_QUEUE })],
  controllers: [FxRatesController],
  providers: [FxRatesService, FrankfurterClient, FxRateRefreshProcessor],
  exports: [FxRatesService],
})
export class FxRatesModule {}
