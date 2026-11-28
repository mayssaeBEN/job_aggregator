import type { PrismaClient } from "../../generated/prisma/client.js";
import { Prisma } from "../../generated/prisma/client.js";
import { DuplicateEmailError } from "./auth.errors.js";
import type { AuthRepository, CreateUserData } from "./auth.types.js";

const userFields = {
  id: true,
  email: true,
  name: true,
  location: true,
  role: true,
  sessionVersion: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { ...userFields, passwordHash: true },
    });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: userFields });
  }

  async create(data: CreateUserData) {
    try {
      return await this.prisma.user.create({ data, select: userFields });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new DuplicateEmailError();
      }
      throw error;
    }
  }

  async incrementSessionVersion(id: string) {
    await this.prisma.user.update({
      where: { id },
      data: { sessionVersion: { increment: 1 } },
    });
  }
}
