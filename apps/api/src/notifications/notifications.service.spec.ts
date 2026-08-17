import { NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { NotificationsService } from "./notifications.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder — same
 * pattern used in `subscriptions.service.spec.ts` and
 * `dashboard.service.spec.ts`.
 */
function chainable(result: unknown) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: () => obj,
    orderBy: () => obj,
    set: () => obj,
    returning: () => Promise.resolve(result),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

const USER_ID = "user-1";
const OTHER_USER_ID = "other-user";
const NOTIFICATION_ID = "notif-1";

function makeNotification(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: NOTIFICATION_ID,
    userId: USER_ID,
    subscriptionId: "sub-1",
    type: "renewal_upcoming",
    message: "Netflix renews in 3 days (15.99 USD).",
    readAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe("NotificationsService", () => {
  let db: {
    select: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let service: NotificationsService;

  beforeEach(() => {
    db = { select: vi.fn(), update: vi.fn() };
    service = new NotificationsService(db as unknown as DrizzleDb);
  });

  it("lists notifications for the current user, newest first", async () => {
    const rows = [makeNotification()];
    db.select.mockReturnValue(chainable(rows));

    const result = await service.findAll(USER_ID);

    expect(db.select).toHaveBeenCalledTimes(1);
    expect(result).toEqual(rows);
  });

  it("filters to unread notifications when unreadOnly is set", async () => {
    const rows = [makeNotification()];
    db.select.mockReturnValue(chainable(rows));

    const result = await service.findAll(USER_ID, { unreadOnly: true });

    expect(result).toEqual(rows);
  });

  it("marks a notification owned by the current user as read", async () => {
    const updated = makeNotification({ readAt: new Date() });
    db.update.mockReturnValue(chainable([updated]));

    const result = await service.markAsRead(USER_ID, NOTIFICATION_ID);

    expect(db.update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(updated);
  });

  it("throws NotFoundException marking a notification not owned by the user as read", async () => {
    db.update.mockReturnValue(chainable([]));

    await expect(service.markAsRead(OTHER_USER_ID, NOTIFICATION_ID)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("marks all unread notifications for the current user as read", async () => {
    const updated = [makeNotification({ readAt: new Date() }), makeNotification({ id: "notif-2", readAt: new Date() })];
    db.update.mockReturnValue(chainable(updated));

    const result = await service.markAllAsRead(USER_ID);

    expect(db.update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(updated);
  });
});
