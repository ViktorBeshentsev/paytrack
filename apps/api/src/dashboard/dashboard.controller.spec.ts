import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../auth/session-auth.guard";
import { DashboardController } from "./dashboard.controller";
import type { DashboardService } from "./dashboard.service";

const USER: AuthUser = { id: "user-1" } as AuthUser;

/**
 * Covers `parseIntWithDefault`, the one piece of real logic in this
 * controller: it turns an optional query-string value into a positive
 * integer, falling back to the endpoint's default for anything that isn't
 * a usable positive number (missing, non-numeric, zero, negative, or
 * fractional-but-still-invalid input gets truncated instead of rejected).
 */
describe("DashboardController", () => {
  let service: {
    getSummary: ReturnType<typeof vi.fn>;
    getSpendOverTime: ReturnType<typeof vi.fn>;
    getSpendByCategory: ReturnType<typeof vi.fn>;
    getSpendByBillingCycle: ReturnType<typeof vi.fn>;
    getUpcomingRenewals: ReturnType<typeof vi.fn>;
  };
  let controller: DashboardController;

  beforeEach(() => {
    service = {
      getSummary: vi.fn().mockResolvedValue({}),
      getSpendOverTime: vi.fn().mockResolvedValue([]),
      getSpendByCategory: vi.fn().mockResolvedValue([]),
      getSpendByBillingCycle: vi.fn().mockResolvedValue([]),
      getUpcomingRenewals: vi.fn().mockResolvedValue([]),
    };
    controller = new DashboardController(service as unknown as DashboardService);
  });

  it("defaults spend-over-time to 12 months when no query param is given", async () => {
    await controller.getSpendOverTime(USER, undefined);
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 12);
  });

  it("parses a valid months value from the query string", async () => {
    await controller.getSpendOverTime(USER, "6");
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 6);
  });

  it("falls back to the default for a non-numeric months value", async () => {
    await controller.getSpendOverTime(USER, "not-a-number");
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 12);
  });

  it("falls back to the default for a zero or negative months value", async () => {
    await controller.getSpendOverTime(USER, "0");
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 12);

    await controller.getSpendOverTime(USER, "-5");
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 12);
  });

  it("truncates a fractional months value rather than rejecting it", async () => {
    await controller.getSpendOverTime(USER, "6.9");
    expect(service.getSpendOverTime).toHaveBeenCalledWith(USER.id, 6);
  });

  it("defaults spend-by-category to 12 months when no query param is given", async () => {
    await controller.getSpendByCategory(USER, undefined);
    expect(service.getSpendByCategory).toHaveBeenCalledWith(USER.id, 12);
  });

  it("parses a valid months value for spend-by-category", async () => {
    await controller.getSpendByCategory(USER, "9");
    expect(service.getSpendByCategory).toHaveBeenCalledWith(USER.id, 9);
  });

  it("defaults spend-by-billing-cycle to 12 months when no query param is given", async () => {
    await controller.getSpendByBillingCycle(USER, undefined);
    expect(service.getSpendByBillingCycle).toHaveBeenCalledWith(USER.id, 12);
  });

  it("parses a valid months value for spend-by-billing-cycle", async () => {
    await controller.getSpendByBillingCycle(USER, "9");
    expect(service.getSpendByBillingCycle).toHaveBeenCalledWith(USER.id, 9);
  });

  it("defaults upcoming-renewals to 30 days when no query param is given", async () => {
    await controller.getUpcomingRenewals(USER, undefined);
    expect(service.getUpcomingRenewals).toHaveBeenCalledWith(USER.id, 30);
  });

  it("parses a valid days value for upcoming-renewals", async () => {
    await controller.getUpcomingRenewals(USER, "7");
    expect(service.getUpcomingRenewals).toHaveBeenCalledWith(USER.id, 7);
  });

  it("falls back to the default days value for invalid input", async () => {
    await controller.getUpcomingRenewals(USER, "abc");
    expect(service.getUpcomingRenewals).toHaveBeenCalledWith(USER.id, 30);
  });
});
