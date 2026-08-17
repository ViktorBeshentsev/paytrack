import { Controller, Get, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { FxRateRefreshProcessor } from "./fx-rate-refresh.processor";
import { FxRatesService } from "./fx-rates.service";

/**
 * Debug/dev endpoints for the FX conversion layer. Requires auth (no
 * `@Public()`) like everything else — this isn't meant for anonymous use,
 * just a convenient way to sanity-check conversions and manually kick the
 * refresh job without waiting for the daily cron.
 */
@ApiTags("fx-rates")
@Controller("api/fx-rates")
export class FxRatesController {
  constructor(
    private readonly fxRatesService: FxRatesService,
    private readonly refreshProcessor: FxRateRefreshProcessor,
  ) {}

  @Get("convert")
  async convert(
    @Query("amount") amount: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    const converted = await this.fxRatesService.convert(Number(amount), from, to);
    return { amount: Number(amount), from, to, converted };
  }

  @Get("refresh-now")
  async refreshNow() {
    await this.refreshProcessor.triggerNow();
    return { triggered: true };
  }
}
