export type AuthUser = {
  id: string;
  email: string;
  name: string;
  location: string | null;
  role: "USER" | "ADMIN";
  sessionVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

export type AuthUserWithPassword = AuthUser & {
  passwordHash: string;
};

export type CreateUserData = {
  email: string;
  name: string;
  passwordHash: string;
};

export interface AuthRepository {
  findByEmail(email: string): Promise<AuthUserWithPassword | null>;
  findById(id: string): Promise<AuthUser | null>;
  create(data: CreateUserData): Promise<AuthUser>;
  incrementSessionVersion(id: string): Promise<void>;
}

export type PublicUser = Omit<AuthUser, "sessionVersion">;
