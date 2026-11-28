import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaApplicationRepository } from "../../src/modules/applications/application.repository.js";
import { PrismaAuthRepository } from "../../src/modules/auth/auth.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("applications API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    authRepository: new PrismaAuthRepository(prisma),
    applicationRepository: new PrismaApplicationRepository(prisma),
  });
  const email = "mysql-application-test@example.com";

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("persists a unique application, updates its status and removes it", async () => {
    const offer = await prisma.jobOffer.findFirstOrThrow({ select: { id: true } });
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "MySQL Application", email, password: "Strong-mysql-pass1!" })
      .expect(201);

    const createdResponse = await agent
      .post("/api/applications")
      .send({ offerId: offer.id, notes: "MySQL test" })
      .expect(201);
    const id = z.object({ data: z.object({ id: z.uuid() }) }).parse(createdResponse.body).data.id;
    await agent.post("/api/applications").send({ offerId: offer.id }).expect(201);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.application.count({ where: { userId: user.id } })).toBe(1);
    await agent.patch(`/api/applications/${id}`).send({ status: "INTERVIEW" }).expect(200);
    const stored = await prisma.application.findUniqueOrThrow({ where: { id } });
    expect(stored.status).toBe("INTERVIEW");
    expect(stored.appliedAt).not.toBeNull();

    await agent.delete(`/api/applications/${id}`).expect(204);
    expect(await prisma.application.count({ where: { userId: user.id } })).toBe(0);
  });
});
