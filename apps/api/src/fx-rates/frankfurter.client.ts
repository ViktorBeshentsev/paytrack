import { Injectable, Logger } from "@nestjs/common";

export interface FrankfurterLatestResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

/**
 * Thin wrapper around frankfurter.app's free, no-API-key-required FX rates
 * endpoint. Always fetched with `base=EUR` so a single call gives us every
 * pair we need, pivoted through EUR.
 */
@Injectable()
export class FrankfurterClient {
  private readonly logger = new Logger(FrankfurterClient.name);

  async fetchLatest(base = "EUR"): Promise<FrankfurterLatestResponse> {
    const url = `https://api.frankfurter.app/latest?base=${base}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`frankfurter.app request failed: ${response.status} ${response.statusText}`);
    }
    const data = (await response.json()) as FrankfurterLatestResponse;
    this.logger.log(`Fetched ${Object.keys(data.rates).length} FX rates (base ${data.base})`);
    return data;
  }
}
