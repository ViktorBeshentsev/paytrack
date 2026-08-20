import { Injectable, Logger } from "@nestjs/common";

interface NbuExchangeRateEntry {
  rate: number;
  cc: string;
  exchangedate: string;
}

/**
 * Thin wrapper around the National Bank of Ukraine's free, no-API-key
 * exchange rate endpoint — the only source this app uses for UAH, since
 * frankfurter.app (ECB reference rates) never publishes a UAH rate at all
 * (confirmed against its live `/currencies` list, which omits UAH). Returns
 * how many UAH equal 1 unit of `valcode` (e.g. `fetchRate("EUR")` returns
 * UAH-per-EUR), which is exactly the shape `FxRateRefreshProcessor` needs to
 * drop straight into its EUR-pivoted rates map.
 */
@Injectable()
export class NbuClient {
  private readonly logger = new Logger(NbuClient.name);

  async fetchRate(valcode: string): Promise<number> {
    const url = `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=${valcode}&json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`NBU exchange rate request failed: ${response.status} ${response.statusText}`);
    }
    const data = (await response.json()) as NbuExchangeRateEntry[];
    const [entry] = data;
    if (!entry) {
      throw new Error(`NBU exchange rate response contained no entry for ${valcode}`);
    }
    this.logger.log(`Fetched NBU rate: 1 ${valcode} = ${entry.rate} UAH`);
    return entry.rate;
  }
}
