import { DuplicateEmailError } from "../../src/modules/auth/auth.errors.js";
import type {
  AuthRepository,
  AuthUser,
  AuthUserWithPassword,
  CreateUserData,
} from "../../src/modules/auth/auth.types.js";

export class MemoryAuthRepository implements AuthRepository {
  private readonly users = new Map<string, AuthUserWithPassword>();
  private nextId = 1;

  findByEmail(email: string) {
    return Promise.resolve([...this.users.values()].find((user) => user.email === email) ?? null);
  }

  findById(id: string): Promise<AuthUser | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }

  create(data: CreateUserData): Promise<AuthUser> {
    if ([...this.users.values()].some((user) => user.email === data.email)) {
      return Promise.reject(new DuplicateEmailError());
    }
    const now = new Date();
    const user: AuthUserWithPassword = {
      id: String(this.nextId++),
      ...data,
      location: null,
      role: "USER",
      sessionVersion: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return Promise.resolve(user);
  }

  incrementSessionVersion(id: string): Promise<void> {
    const user = this.users.get(id);
    if (user) user.sessionVersion += 1;
    return Promise.resolve();
  }

  promoteToAdmin(email: string): void {
    const user = [...this.users.values()].find((candidate) => candidate.email === email);
    if (user) user.role = "ADMIN";
  }
}
