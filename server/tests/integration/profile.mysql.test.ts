import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaAuthRepository } from "../../src/modules/auth/auth.repository.js";
import { PrismaProfileRepository } from "../../src/modules/profile/profile.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("profile API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    authRepository: new PrismaAuthRepository(prisma),
    profileRepository: new PrismaProfileRepository(prisma),
  });
  const email = "mysql-profile-test@example.com";
  const normalizedSkills = ["rust profile test", "kotlin profile test"];

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email } });
    await prisma.skill.deleteMany({ where: { normalizedName: { in: normalizedSkills } } });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await prisma.skill.deleteMany({ where: { normalizedName: { in: normalizedSkills } } });
    await prisma.$disconnect();
  });

  it("atomically persists profile, skills and partial preferences", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "MySQL Profile", email, password: "Strong-mysql-pass1!" })
      .expect(201);

    await agent
      .patch("/api/profile")
      .send({
        location: "Paris",
        skills: ["Rust Profile Test", "Kotlin Profile Test"],
        preferences: {
          preferredLocations: ["Paris", "Lyon"],
          contractTypes: ["CDI"],
          salaryMin: 55_000,
          remotePreference: "REMOTE",
          keywords: ["Backend"],
        },
      })
      .expect(200);
    await agent.patch("/api/profile").send({ preferences: { salaryMin: 60_000 } }).expect(200);

    const profile = z
      .object({
        data: z.object({
          location: z.string().nullable(),
          skills: z.array(z.object({ name: z.string() })),
          preferences: z.object({
            preferredLocations: z.array(z.string()),
            contractTypes: z.array(z.string()),
            salaryMin: z.number().nullable(),
            remotePreference: z.string().nullable(),
          }),
        }),
      })
      .parse((await agent.get("/api/profile").expect(200)).body).data;
    expect(profile.location).toBe("Paris");
    expect(profile.skills.map(({ name }) => name).sort()).toEqual(
      ["Kotlin Profile Test", "Rust Profile Test"].sort(),
    );
    expect(profile.preferences).toMatchObject({
      preferredLocations: ["Paris", "Lyon"],
      contractTypes: ["CDI"],
      salaryMin: 60_000,
      remotePreference: "REMOTE",
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.userSkill.count({ where: { userId: user.id } })).toBe(2);
    expect(await prisma.userPreference.count({ where: { userId: user.id } })).toBe(1);
  });
});
