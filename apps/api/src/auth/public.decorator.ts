import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/**
 * Opt a route out of the global SessionAuthGuard, e.g. health checks,
 * the Better Auth handler itself, and login/register endpoints.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
