import { ExecutionContext, Injectable } from "@nestjs/common";
import { ThrottlerGuard } from "@nestjs/throttler";
import type { Request } from "express";

/**
 * Better Auth is mounted as a single catch-all route (`ALL /api/auth/*path`),
 * so a plain `@Throttle()` on that one handler would rate-limit *everything*
 * under /api/auth — including `get-session`, which `useSession()` and the
 * notifications poller call frequently as part of completely normal usage.
 * That would make the app unusable under its own rate limit.
 *
 * Instead this guard only turns on throttling for the credential-guessing
 * targets (sign-in/sign-up), by inspecting the forwarded request path, and
 * no-ops for everything else under /api/auth/*.
 */
const THROTTLED_SUFFIXES = ["/sign-in/email", "/sign-up/email", "/sign-in/social"];

@Injectable()
export class AuthRateLimitGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const path = request.path ?? request.url ?? "";
    const isThrottledRoute = THROTTLED_SUFFIXES.some((suffix) => path.endsWith(suffix));
    return !isThrottledRoute;
  }
}
