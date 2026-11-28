import type { RequestHandler } from "express";

import type { AppEnv } from "../../config/env.js";
import { createRequireAuth } from "./auth.middleware.js";
import { AuthService } from "./auth.service.js";
import type { AuthRepository } from "./auth.types.js";
import { TokenService } from "./token.service.js";

export type AuthContext = {
  authService: AuthService;
  tokenService: TokenService;
  requireAuth: RequestHandler;
};

export function createAuthContext(env: AppEnv, repository: AuthRepository): AuthContext {
  const authService = new AuthService(repository);
  const tokenService = new TokenService(env);

  return {
    authService,
    tokenService,
    requireAuth: createRequireAuth(authService, tokenService, env.AUTH_COOKIE_NAME),
  };
}
