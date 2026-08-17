import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthController } from "./auth.controller";
import type { Auth } from "./better-auth.config";

/**
 * Covers the request/response translation logic in `handle()` — the only
 * real logic in this controller: building a fetch-spec `Request` out of an
 * Express `req` (method, URL, headers, and the GET/HEAD-must-have-no-body
 * rule) and forwarding Better Auth's fetch-spec `Response` back onto the
 * Express `res` (status, headers, body).
 */
function makeReq(overrides: Partial<Request> = {}): Request {
  return {
    protocol: "http",
    originalUrl: "/api/auth/sign-in/email",
    method: "POST",
    headers: { "content-type": "application/json", cookie: "a=b" },
    body: { email: "ada@example.com", password: "secret" },
    get: (name: string) => (name === "host" ? "localhost:3000" : undefined),
    ...overrides,
  } as unknown as Request;
}

function makeRes() {
  const headers: Record<string, string> = {};
  return {
    status: vi.fn(),
    setHeader: vi.fn((key: string, value: string) => {
      headers[key] = value;
    }),
    send: vi.fn(),
    _headers: headers,
  };
}

describe("AuthController", () => {
  let auth: { handler: ReturnType<typeof vi.fn> };
  let controller: AuthController;

  beforeEach(() => {
    auth = { handler: vi.fn() };
    controller = new AuthController(auth as unknown as Auth);
  });

  it("forwards method, URL, headers, and body to Better Auth's handler for a POST request", async () => {
    auth.handler.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const req = makeReq();
    const res = makeRes();

    await controller.handle(req, res as unknown as Response);

    expect(auth.handler).toHaveBeenCalledTimes(1);
    const forwarded = auth.handler.mock.calls[0]![0] as globalThis.Request;
    expect(forwarded.method).toBe("POST");
    expect(forwarded.url).toBe("http://localhost:3000/api/auth/sign-in/email");
    expect(forwarded.headers.get("content-type")).toBe("application/json");
    expect(forwarded.headers.get("cookie")).toBe("a=b");
    expect(await forwarded.text()).toBe(JSON.stringify(req.body));
  });

  it("sends no body on a GET request, even though req.body may be an empty object", async () => {
    auth.handler.mockResolvedValue(new Response(null, { status: 200 }));

    const req = makeReq({ method: "GET", body: {} });
    const res = makeRes();

    await controller.handle(req, res as unknown as Response);

    const forwarded = auth.handler.mock.calls[0]![0] as globalThis.Request;
    expect(forwarded.method).toBe("GET");
    expect(await forwarded.text()).toBe("");
  });

  it("forwards the response status, headers, and body from Better Auth back onto the Express response", async () => {
    auth.handler.mockResolvedValue(
      new Response(JSON.stringify({ user: { id: "user-1" } }), {
        status: 201,
        headers: { "content-type": "application/json", "set-cookie": "session=abc" },
      }),
    );

    const req = makeReq();
    const res = makeRes();

    await controller.handle(req, res as unknown as Response);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res._headers["content-type"]).toBe("application/json");
    expect(res._headers["set-cookie"]).toBe("session=abc");
    expect(res.send).toHaveBeenCalledTimes(1);
    const sentBody = (res.send as ReturnType<typeof vi.fn>).mock.calls[0]![0] as Buffer;
    expect(JSON.parse(sentBody.toString())).toEqual({ user: { id: "user-1" } });
  });
});
