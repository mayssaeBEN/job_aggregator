import type { CookieOptions } from "express";
import { Router } from "express";
import rateLimit from "express-rate-limit";

import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import type { AuthContext } from "./auth.context.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";

function cookieOptions(env: AppEnv): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: env.JWT_TTL_SECONDS * 1_000,
    path: "/",
  };
}

export function createAuthRouter(env: AppEnv, context: AuthContext) {
  const router = Router();
  const { authService, tokenService, requireAuth } = context;
  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1_000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "AUTH_RATE_LIMIT_EXCEEDED", message: "Too many attempts" } },
  });

  router.use((_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });

  router.post("/register", authRateLimit, async (request, response) => {
    const input = registerSchema.parse(request.body);
    const user = await authService.register(input);
    response.cookie(env.AUTH_COOKIE_NAME, await tokenService.create(user), cookieOptions(env));
    response.status(201).json({ data: { user: authService.toPublicUser(user) } });
  });

  router.post("/login", authRateLimit, async (request, response) => {
    const input = loginSchema.parse(request.body);
    const user = await authService.login(input);
    response.cookie(env.AUTH_COOKIE_NAME, await tokenService.create(user), cookieOptions(env));
    response.status(200).json({ data: { user: authService.toPublicUser(user) } });
  });

  router.post("/logout", requireAuth, async (request, response) => {
    if (!request.authenticatedUserId) {
      throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
    }
    await authService.logout(request.authenticatedUserId);
    const options = cookieOptions(env);
    response.clearCookie(env.AUTH_COOKIE_NAME, {
      httpOnly: options.httpOnly,
      secure: options.secure,
      sameSite: options.sameSite,
      path: options.path,
    });
    response.status(204).send();
  });

  router.get("/me", requireAuth, (request, response) => {
    response.status(200).json({ data: { user: request.authenticatedUser } });
  });

  return router;
}
