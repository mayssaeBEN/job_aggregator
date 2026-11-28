import { argon2id, hash, verify } from "argon2";

import { AppError } from "../../utils/app-error.js";
import { DuplicateEmailError } from "./auth.errors.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";
import type { AuthRepository, AuthUser, PublicUser } from "./auth.types.js";

const passwordHashOptions = {
  type: argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export class AuthService {
  constructor(private readonly repository: AuthRepository) {}

  async register(input: RegisterInput): Promise<AuthUser> {
    if (await this.repository.findByEmail(input.email)) {
      throw new AppError(409, "EMAIL_ALREADY_USED", "An account already uses this email");
    }

    const passwordHash = await hash(input.password, passwordHashOptions);

    try {
      return await this.repository.create({ email: input.email, name: input.name, passwordHash });
    } catch (error) {
      if (error instanceof DuplicateEmailError) {
        throw new AppError(409, "EMAIL_ALREADY_USED", "An account already uses this email");
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<AuthUser> {
    const user = await this.repository.findByEmail(input.email);
    if (!user) {
      await hash(input.password, passwordHashOptions);
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }
    if (!(await verify(user.passwordHash, input.password))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }
    return user;
  }

  async getAuthenticatedUser(userId: string, sessionVersion: number): Promise<AuthUser> {
    const user = await this.repository.findById(userId);
    if (!user || user.sessionVersion !== sessionVersion) {
      throw new AppError(401, "INVALID_SESSION", "Authentication is required");
    }
    return user;
  }

  async logout(userId: string) {
    await this.repository.incrementSessionVersion(userId);
  }

  toPublicUser(user: AuthUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      location: user.location,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
