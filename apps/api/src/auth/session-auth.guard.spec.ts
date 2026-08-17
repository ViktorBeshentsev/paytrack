import { UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession, AuthUser } from "./session-auth.guard";
import { SessionAuthGuard } from "./session-auth.guard";

/**
 * Builds a minimal fake ExecutionContext around a request object, matching
 * the shape SessionAuthGuard actually reads: getHandler()/getClass() (for
 * the Reflector's @Public() lookup) and switchToHttp().getRequest().
 */
function makeContext(request: Request & { user?: AuthUser; session?: AuthSession }): ExecutionContext {
  return {
    getHandler: () => function handler() {},
    getClass: () => class TestController {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => undefined,
    }),
  } as unknown as ExecutionContext;
}

function makeRequest(headers: Record<string, string> = { cookie: "session=abc" }) {
  return { headers } as unknown as Request & { user?: AuthUser; session?: AuthSession };
}

describe("SessionAuthGuard", () => {
  let reflector: { getAllAndOverride: ReturnType<typeof vi.fn> };
  let getSession: ReturnType<typeof vi.fn>;
  let guard: SessionAuthGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: vi.fn() };
    getSession = vi.fn();
    guard = new SessionAuthGuard(
      reflector as unknown as Reflector,
      { api: { getSession } } as never,
    );
  });

  it("allows a request with a valid session and attaches the user/session to the request", async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    const user: AuthUser = { id: "user-1", email: "ada@example.com" } as AuthUser;
    const session: AuthSession = { id: "sess-1" } as AuthSession;
    getSession.mockResolvedValue({ user, session });

    const request = makeRequest();
    const context = makeContext(request);

    const result = await guard.canActivate(context);

    expect(result).toBe(true);
    expect(request.user).toBe(user);
    expect(request.session).toBe(session);
    expect(getSession).toHaveBeenCalledWith({ headers: expect.any(Headers) });
  });

  it("forwards the request headers to Better Auth's getSession as fetch-style Headers", async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    getSession.mockResolvedValue({ user: { id: "user-1" }, session: { id: "sess-1" } });

    const request = makeRequest({ cookie: "session=abc", "x-custom": "v1" });
    await guard.canActivate(makeContext(request));

    const passedHeaders = getSession.mock.calls[0]![0].headers as Headers;
    expect(passedHeaders.get("cookie")).toBe("session=abc");
    expect(passedHeaders.get("x-custom")).toBe("v1");
  });

  it("allows a @Public()-marked route without checking a session at all", async () => {
    reflector.getAllAndOverride.mockReturnValue(true);

    const request = makeRequest({});
    const result = await guard.canActivate(makeContext(request));

    expect(result).toBe(true);
    expect(getSession).not.toHaveBeenCalled();
    expect(request.user).toBeUndefined();
  });

  it("throws UnauthorizedException when there is no session on a non-public route", async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    getSession.mockResolvedValue(null);

    const request = makeRequest({});
    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(UnauthorizedException);
  });

  it("throws UnauthorizedException when getSession resolves without a user (invalid/expired session)", async () => {
    reflector.getAllAndOverride.mockReturnValue(false);
    getSession.mockResolvedValue({ user: null, session: null });

    const request = makeRequest({});
    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });
});
