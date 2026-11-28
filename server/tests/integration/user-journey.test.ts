import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { buildRecommendationProfile } from "../../src/modules/recommendations/recommendation-profile.js";
import { MemoryApplicationRepository } from "../helpers/memory-application-repository.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { MemoryFavoriteRepository } from "../helpers/memory-favorite-repository.js";
import { makeOffer, MemoryOfferRepository } from "../helpers/memory-offer-repository.js";
import { MemoryProfileRepository } from "../helpers/memory-profile-repository.js";
import { MemoryRecommendationRepository } from "../helpers/memory-recommendation-repository.js";
import { testEnv } from "../helpers/test-env.js";

const primaryOffer = makeOffer(1, {
  title: "Backend TypeScript API",
  description: "Développement d'une API Node.js avec TypeScript.",
});
const secondaryOffer = makeOffer(2, {
  title: "Frontend React",
  location: "Lyon",
  description: "Développement d'interfaces React.",
  skills: [{ isRequired: true, skill: { id: "skill-react", name: "React" } }],
});
const offers = [primaryOffer, secondaryOffer];

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().min(1),
  }),
});
const applicationSchema = z.object({ data: z.object({ id: z.uuid() }) });
const listSchema = z.object({ data: z.array(z.unknown()) });

describe("complete backend user journey", () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(testEnv, createLogger(testEnv), {
      applicationRepository: new MemoryApplicationRepository(offers),
      authRepository: new MemoryAuthRepository(),
      favoriteRepository: new MemoryFavoriteRepository(offers),
      offerRepository: new MemoryOfferRepository(offers),
      profileRepository: new MemoryProfileRepository(),
      recommendationRepository: new MemoryRecommendationRepository(offers, {
        "1": buildRecommendationProfile({
          explicitSkills: ["TypeScript"],
          preferredLocations: ["Paris"],
          contractTypes: ["CDI"],
          salaryMin: 40_000,
          remotePreference: "HYBRID",
          keywords: ["API"],
        }),
        "2": buildRecommendationProfile({
          explicitSkills: ["React"],
          preferredLocations: ["Lyon"],
          contractTypes: [],
          salaryMin: null,
          remotePreference: null,
          keywords: ["interfaces"],
        }),
      }),
    });
  });

  async function register(email: string, name: string) {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name, email, password: "A-strong-pass1!" })
      .expect(201);
    return agent;
  }

  it("supports the main journey from registration to logout", async () => {
    const agent = await register("journey@example.com", "Journey User");

    await agent.get("/api/auth/me").expect(200);
    await agent
      .patch("/api/profile")
      .send({
        location: "Paris",
        skills: ["TypeScript", "Node.js"],
        preferences: { contractTypes: ["CDI"], salaryMin: 40_000 },
      })
      .expect(200);

    const search = await agent.get("/api/offers?search=TypeScript&location=Paris").expect(200);
    expect(listSchema.parse(search.body).data).toHaveLength(1);
    await agent.get(`/api/offers/${primaryOffer.id}`).expect(200);

    await agent.post(`/api/favorites/${primaryOffer.id}`).expect(201);
    expect(listSchema.parse((await agent.get("/api/favorites").expect(200)).body).data).toHaveLength(
      1,
    );

    const application = applicationSchema.parse(
      (
        await agent
          .post("/api/applications")
          .send({ offerId: primaryOffer.id, status: "APPLIED", notes: "Envoyée" })
          .expect(201)
      ).body,
    ).data;
    await agent
      .patch(`/api/applications/${application.id}`)
      .send({ status: "INTERVIEW" })
      .expect(200);

    const recommendations = await agent.get("/api/recommendations?limit=1").expect(200);
    expect(
      z
        .object({ data: z.array(z.object({ offer: z.object({ id: z.uuid() }) })) })
        .parse(recommendations.body).data[0]?.offer.id,
    ).toBe(primaryOffer.id);

    await agent.post("/api/auth/logout").expect(204);
    expect(errorSchema.parse((await agent.get("/api/profile").expect(401)).body).error.code).toBe(
      "AUTHENTICATION_REQUIRED",
    );
  });

  it("isolates all personal resources between two simultaneous sessions", async () => {
    const alice = await register("alice-journey@example.com", "Alice");
    const bob = await register("bob-journey@example.com", "Bob");

    await alice.patch("/api/profile").send({ location: "Paris" }).expect(200);
    await bob.patch("/api/profile").send({ location: "Lyon" }).expect(200);
    await alice.post(`/api/favorites/${primaryOffer.id}`).expect(201);
    await alice.post("/api/applications").send({ offerId: primaryOffer.id }).expect(201);

    expect(listSchema.parse((await bob.get("/api/favorites").expect(200)).body).data).toEqual([]);
    expect(listSchema.parse((await bob.get("/api/applications").expect(200)).body).data).toEqual([]);
    expect(
      z
        .object({ data: z.object({ location: z.string().nullable() }) })
        .parse((await alice.get("/api/profile").expect(200)).body).data.location,
    ).toBe("Paris");
    expect(
      z
        .object({ data: z.object({ location: z.string().nullable() }) })
        .parse((await bob.get("/api/profile").expect(200)).body).data.location,
    ).toBe("Lyon");
  });

  it("keeps a consistent error contract across validation, domain and routing failures", async () => {
    const agent = await register("errors-journey@example.com", "Error User");
    const validation = errorSchema.parse(
      (await agent.post("/api/applications").send({ offerId: "invalid" }).expect(400)).body,
    );
    const missing = errorSchema.parse(
      (
        await agent
          .post("/api/favorites/99999999-9999-4999-8999-999999999999")
          .expect(404)
      ).body,
    );
    const route = errorSchema.parse((await agent.get("/api/does-not-exist").expect(404)).body);

    expect(validation.error.code).toBe("VALIDATION_ERROR");
    expect(missing.error.code).toBe("OFFER_NOT_FOUND");
    expect(route.error.code).toBe("ROUTE_NOT_FOUND");
  });
});
