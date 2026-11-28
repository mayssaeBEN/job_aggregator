import type { PublicUser } from "../modules/auth/auth.types.js";

declare global {
  namespace Express {
    interface Request {
      authenticatedUser?: PublicUser;
      authenticatedUserId?: string;
    }
  }
}

export {};
