import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { AUTH_INSTANCE } from "./auth.constants";
import type { Auth } from "./better-auth.config";
import { IS_PUBLIC_KEY } from "./public.decorator";

export type AuthUser = Auth["$Infer"]["Session"]["user"];
export type AuthSession = Auth["$Infer"]["Session"]["session"];

function toFetchHeaders(req: Request): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else if (value !== undefined) {
      headers.append(key, value);
    }
  }
  return headers;
}

/**
 * Global guard: calls Better Auth's `auth.api.getSession()` for every
 * request and attaches the resulting user/session to `req`. Routes (or
 * whole controllers) can opt out with `@Public()`.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTH_INSTANCE) private readonly auth: Auth,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser; session?: AuthSession }>();

    const result = await this.auth.api.getSession({
      headers: toFetchHeaders(request),
    });

    if (!result?.user) {
      throw new UnauthorizedException("Not authenticated");
    }

    request.user = result.user as AuthUser;
    request.session = result.session as AuthSession;
    return true;
  }
}
