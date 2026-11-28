import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaAuthRepository } from "../../src/modules/auth/auth.repository.js";
import { PrismaFavoriteRepository } from "../../src/modules/favorites/favorite.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("favorites API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    authRepository: new PrismaAuthRepository(prisma),
    favoriteRepository: new PrismaFavoriteRepository(prisma),
  });
  const email = "mysql-favorite-test@example.com";

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it("persists one favorite per user and offer, then removes it", async () => {
    const offer = await prisma.jobOffer.findFirstOrThrow({ select: { id: true } });
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "MySQL Favorite", email, password: "Strong-mysql-pass1!" })
      .expect(201);

    await agent.post(`/api/favorites/${offer.id}`).expect(201);
    await agent.post(`/api/favorites/${offer.id}`).expect(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.favorite.count({ where: { userId: user.id } })).toBe(1);
    const list = await agent.get("/api/favorites").expect(200);
    expect(z.object({ data: z.array(z.unknown()) }).parse(list.body).data).toHaveLength(1);

    await agent.delete(`/api/favorites/${offer.id}`).expect(204);
    expect(await prisma.favorite.count({ where: { userId: user.id } })).toBe(0);
  });
});
