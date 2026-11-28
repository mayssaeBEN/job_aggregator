import { jwtVerify, SignJWT } from "jose";

import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../utils/app-error.js";
import type { AuthUser } from "./auth.types.js";

type SessionClaims = { userId: string; sessionVersion: number };

export class TokenService {
  private readonly secret: Uint8Array;

  constructor(private readonly env: AppEnv) {
    this.secret = new TextEncoder().encode(env.JWT_SECRET);
  }

  create(user: AuthUser) {
    return new SignJWT({ sessionVersion: user.sessionVersion })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject(user.id)
      .setIssuer(this.env.JWT_ISSUER)
      .setAudience(this.env.JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${this.env.JWT_TTL_SECONDS}s`)
      .sign(this.secret);
  }

  async verify(token: string): Promise<SessionClaims> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        algorithms: ["HS256"],
        issuer: this.env.JWT_ISSUER,
        audience: this.env.JWT_AUDIENCE,
      });

      if (!payload.sub || typeof payload.sessionVersion !== "number") throw new Error();
      return { userId: payload.sub, sessionVersion: payload.sessionVersion };
    } catch {
      throw new AppError(401, "INVALID_SESSION", "Authentication is required");
    }
  }
}
