import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaAuthRepository } from "../../src/modules/auth/auth.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("authentication API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    authRepository: new PrismaAuthRepository(prisma),
  });
  const email = "mysql-auth-test@example.com";

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("persists a registered user and enforces the unique email constraint", async () => {
    const payload = { name: "MySQL Test", email, password: "Strong-mysql-pass1!" };
    await request(app).post("/api/auth/register").send(payload).expect(201);
    const storedUser = await prisma.user.findUnique({ where: { email } });

    expect(storedUser?.passwordHash).not.toBe(payload.password);
    await request(app).post("/api/auth/register").send(payload).expect(409);
  });
});
