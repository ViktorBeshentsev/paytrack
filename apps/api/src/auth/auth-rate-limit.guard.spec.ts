import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { ThrottlerException } from "@nestjs/throttler";
import type { Request } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthRateLimitGuard } from "./auth-rate-limit.guard";

/**
 * In-memory stand-in for ThrottlerStorageService: counts hits per key within
 * a single test, mirroring the real `increment()` signature/return shape
 * closely enough for ThrottlerGuard.handleRequest to make its
 * allow/block decision.
 */
function makeStorageService(limit: number) {
  const hits = new Map<string, number>();
  return {
    increment: vi.fn(async (key: string) => {
      const totalHits = (hits.get(key) ?? 0) + 1;
      hits.set(key, totalHits);
      return {
        totalHits,
        timeToExpire: 60,
        isBlocked: totalHits > limit,
        timeToBlockExpire: totalHits > limit ? 60 : 0,
      };
    }),
  };
}

function makeContext(path: string, ip = "1.2.3.4"): ExecutionContext {
  const req = { path, url: path, headers: {}, ip } as unknown as Request;
  const res = { header: vi.fn() };
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => res,
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

describe("AuthRateLimitGuard", () => {
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    reflector = { getAllAndOverride: vi.fn().mockReturnValue(undefined) };
  });

  async function makeGuard(limit: number) {
    const storageService = makeStorageService(limit);
    const guard = new AuthRateLimitGuard(
      [{ ttl: 60_000, limit }],
      storageService as never,
      reflector as unknown as Reflector,
    );
    await guard.onModuleInit();
    return { guard, storageService };
  }

  it("only activates throttling for the sign-in/sign-up/social routes, not other /api/auth/* routes", async () => {
    const { guard, storageService } = await makeGuard(10);

    // get-session is polled constantly by useSession()/the notifications
    // poller — it must never be counted against the throttle bucket.
    const passthroughPaths = [
      "/api/auth/get-session",
      "/api/auth/sign-out",
      "/api/auth/callback/google",
    ];

    for (const path of passthroughPaths) {
      const result = await guard.canActivate(makeContext(path));
      expect(result).toBe(true);
    }
    expect(storageService.increment).not.toHaveBeenCalled();
  });

  it("activates throttling for the sign-in/sign-up/social routes", async () => {
    const { guard, storageService } = await makeGuard(10);

    const throttledPaths = [
      "/api/auth/sign-in/email",
      "/api/auth/sign-up/email",
      "/api/auth/sign-in/social",
    ];

    for (const path of throttledPaths) {
      await guard.canActivate(makeContext(path));
    }
    expect(storageService.increment).toHaveBeenCalledTimes(throttledPaths.length);
  });

  it("blocks further attempts once the per-IP limit is exceeded on a throttled route", async () => {
    const limit = 3;
    const { guard } = await makeGuard(limit);
    const path = "/api/auth/sign-in/email";

    for (let i = 0; i < limit; i++) {
      await expect(guard.canActivate(makeContext(path))).resolves.toBe(true);
    }

    await expect(guard.canActivate(makeContext(path))).rejects.toThrow(ThrottlerException);
  });

  it("tracks separate IPs independently so one abusive IP doesn't block another", async () => {
    const limit = 2;
    const { guard } = await makeGuard(limit);
    const path = "/api/auth/sign-in/email";

    await guard.canActivate(makeContext(path, "1.1.1.1"));
    await guard.canActivate(makeContext(path, "1.1.1.1"));
    await expect(guard.canActivate(makeContext(path, "1.1.1.1"))).rejects.toThrow(
      ThrottlerException,
    );

    // A different IP still has its own untouched bucket.
    await expect(guard.canActivate(makeContext(path, "9.9.9.9"))).resolves.toBe(true);
  });
});
