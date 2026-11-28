import type { Request, RequestHandler } from "express";

import { AppError } from "../../utils/app-error.js";
import type { AuthService } from "./auth.service.js";
import type { TokenService } from "./token.service.js";

function getCookie(request: Request, name: string): string | undefined {
  const cookies = request.cookies as unknown as Record<string, unknown>;
  const value = cookies[name];
  return typeof value === "string" ? value : undefined;
}

export function createRequireAuth(
  authService: AuthService,
  tokenService: TokenService,
  cookieName: string,
): RequestHandler {
  return async (request, response, next) => {
    try {
      const token = getCookie(request, cookieName);
      if (!token) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
      const claims = await tokenService.verify(token);
      const user = await authService.getAuthenticatedUser(claims.userId, claims.sessionVersion);
      request.authenticatedUserId = user.id;
      request.authenticatedUser = authService.toPublicUser(user);
      response.setHeader("Cache-Control", "no-store");
      next();
    } catch (error) {
      next(error);
    }
  };
}
