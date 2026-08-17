import { All, Controller, Inject, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { AUTH_INSTANCE } from "./auth.constants";
import type { Auth } from "./better-auth.config";
import { Public } from "./public.decorator";

function toFetchRequest(req: Request): globalThis.Request {
  const url = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else if (value !== undefined) {
      headers.append(key, value);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  return new globalThis.Request(url, {
    method: req.method,
    headers,
    body: hasBody ? JSON.stringify(req.body) : undefined,
    duplex: hasBody ? "half" : undefined,
  });
}

/**
 * Catch-all route forwarding every `/api/auth/*` request into Better
 * Auth's fetch-style handler. Marked @Public() so the SessionAuthGuard
 * doesn't try to resolve a session before Better Auth itself has run
 * (e.g. during sign-in).
 */
@Controller("api/auth")
export class AuthController {
  constructor(@Inject(AUTH_INSTANCE) private readonly auth: Auth) {}

  @Public()
  @All("*path")
  async handle(@Req() req: Request, @Res() res: Response) {
    const request = toFetchRequest(req);
    const response = await this.auth.handler(request);

    res.status(response.status);
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    const body = await response.arrayBuffer();
    res.send(Buffer.from(body));
  }
}
