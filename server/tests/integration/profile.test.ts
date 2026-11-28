import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { MemoryProfileRepository } from "../helpers/memory-profile-repository.js";
import { testEnv } from "../helpers/test-env.js";

const profileSchema = z.object({
  data: z.object({
    id: z.string(),
    name: z.string(),
    location: z.string().nullable(),
    skills: z.array(z.object({ id: z.string(), name: z.string() })),
    preferences: z.object({
      preferredLocations: z.array(z.string()),
      contractTypes: z.array(z.string()),
      salaryMin: z.number().nullable(),
      remotePreference: z.string().nullable(),
      keywords: z.array(z.string()),
    }),
  }),
});

describe("profile API", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(testEnv, createLogger(testEnv), {
      authRepository: new MemoryAuthRepository(),
      profileRepository: new MemoryProfileRepository(),
    });
  });

  async function registeredAgent(email: string) {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "A-strong-pass1!" })
      .expect(201);
    return agent;
  }

  it("protects profile routes", async () => {
    await request(app).get("/api/profile").expect(401);
    await request(app).patch("/api/profile").send({ name: "Intruder" }).expect(401);
  });

  it("returns the authenticated user's profile with empty preferences", async () => {
    const agent = await registeredAgent("profile@example.com");
    const profile = profileSchema.parse((await agent.get("/api/profile").expect(200)).body).data;
    expect(profile).toMatchObject({ id: "1", skills: [], preferences: { salaryMin: null } });
  });

  it("updates fields, skills and preferences without erasing omitted values", async () => {
    const agent = await registeredAgent("profile-update@example.com");
    const first = profileSchema.parse(
      (
        await agent
          .patch("/api/profile")
          .send({
            name: "Alice Martin",
            location: "Paris",
            skills: ["TypeScript", "typescript", "Node.js"],
            preferences: {
              preferredLocations: ["Paris", "Remote"],
              contractTypes: ["CDI", "FREELANCE"],
              salaryMin: 45_000,
              remotePreference: "HYBRID",
              keywords: ["API", "Backend"],
            },
          })
          .expect(200)
      ).body,
    ).data;
    expect(first.skills.map(({ name }) => name)).toEqual(["TypeScript", "Node.js"]);

    const second = profileSchema.parse(
      (await agent.patch("/api/profile").send({ preferences: { salaryMin: 50_000 } }).expect(200))
        .body,
    ).data;
    expect(second.preferences).toMatchObject({
      preferredLocations: ["Paris", "Remote"],
      contractTypes: ["CDI", "FREELANCE"],
      salaryMin: 50_000,
    });
    expect(second.skills).toHaveLength(2);
  });

  it("allows explicit clearing and rejects malformed or empty updates", async () => {
    const agent = await registeredAgent("profile-validation@example.com");
    const cleared = profileSchema.parse(
      (
        await agent
          .patch("/api/profile")
          .send({ location: null, skills: [], preferences: { keywords: [] } })
          .expect(200)
      ).body,
    ).data;
    expect(cleared).toMatchObject({ location: null, skills: [], preferences: { keywords: [] } });
    await agent.patch("/api/profile").send({}).expect(400);
    await agent.patch("/api/profile").send({ admin: true }).expect(400);
    await agent.patch("/api/profile").send({ preferences: {} }).expect(400);
    await agent.patch("/api/profile").send({ preferences: { salaryMin: -1 } }).expect(400);
  });

  it("strictly isolates profiles between authenticated users", async () => {
    const alice = await registeredAgent("alice-profile@example.com");
    const bob = await registeredAgent("bob-profile@example.com");
    await alice.patch("/api/profile").send({ location: "Paris" }).expect(200);
    await bob.patch("/api/profile").send({ location: "Lyon" }).expect(200);

    expect(profileSchema.parse((await alice.get("/api/profile").expect(200)).body).data.location).toBe(
      "Paris",
    );
    expect(profileSchema.parse((await bob.get("/api/profile").expect(200)).body).data.location).toBe(
      "Lyon",
    );
  });
});
