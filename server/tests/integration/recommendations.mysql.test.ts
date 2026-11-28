import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaAuthRepository } from "../../src/modules/auth/auth.repository.js";
import { PrismaRecommendationRepository } from "../../src/modules/recommendations/recommendation.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const seededUserPassword = process.env.SEED_USER_PASSWORD ?? "Local-test-pass1!";

describe.skipIf(!databaseUrl)("recommendations API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    authRepository: new PrismaAuthRepository(prisma),
    recommendationRepository: new PrismaRecommendationRepository(prisma),
  });

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it("scores seeded offers from the persisted profile and relations", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ email: "walid.demo@example.com", password: seededUserPassword })
      .expect(200);
    const result = z
      .object({
        data: z.array(
          z.object({
            score: z.number().positive(),
            reasons: z.array(z.string()).min(1),
            offer: z.object({ id: z.uuid(), skills: z.array(z.unknown()) }),
          }),
        ),
        meta: z.object({ strategy: z.literal("profile"), fallback: z.literal(false) }),
      })
      .parse((await agent.get("/api/recommendations?limit=3").expect(200)).body);

    expect(result.data.length).toBeGreaterThan(0);
    expect(result.data.length).toBeLessThanOrEqual(3);
  });
});
