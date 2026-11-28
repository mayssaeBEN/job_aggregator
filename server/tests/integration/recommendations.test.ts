import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { buildRecommendationProfile } from "../../src/modules/recommendations/recommendation-profile.js";
import type { RecommendationEngine } from "../../src/modules/recommendations/recommendation.types.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";
import { MemoryRecommendationRepository } from "../helpers/memory-recommendation-repository.js";
import { testEnv } from "../helpers/test-env.js";

const parisOffer = makeOffer(1, { title: "TypeScript API", description: "API backend" });
const lyonOffer = makeOffer(2, {
  title: "React Lyon",
  location: "Lyon",
  description: "Interfaces React",
  skills: [{ isRequired: true, skill: { id: "skill-react", name: "React" } }],
});
const profiles = {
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
};

const responseSchema = z.object({
  data: z.array(
    z.object({
      score: z.number(),
      reasons: z.array(z.string()),
      offer: z.object({ id: z.uuid() }),
    }),
  ),
  meta: z.object({ strategy: z.string(), fallback: z.boolean(), total: z.number() }),
});

describe("recommendations API", () => {
  let authRepository: MemoryAuthRepository;

  beforeEach(() => {
    authRepository = new MemoryAuthRepository();
  });

  function createRecommendationsApp(engine?: RecommendationEngine, timeoutMs?: number) {
    return createApp(testEnv, createLogger(testEnv), {
      authRepository,
      recommendationRepository: new MemoryRecommendationRepository([parisOffer, lyonOffer], profiles),
      ...(engine ? { recommendationEngine: engine } : {}),
      ...(timeoutMs === undefined ? {} : { recommendationTimeoutMs: timeoutMs }),
    });
  }

  async function registeredAgent(app: ReturnType<typeof createApp>, email: string) {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "A-strong-pass1!" })
      .expect(201);
    return agent;
  }

  it("protects the endpoint and validates the limit", async () => {
    const app = createRecommendationsApp();
    await request(app).get("/api/recommendations").expect(401);
    const agent = await registeredAgent(app, "recommendation-validation@example.com");
    await agent.get("/api/recommendations?limit=0").expect(400);
    await agent.get("/api/recommendations?unknown=true").expect(400);
  });

  it("ranks offers from the authenticated profile and applies the limit", async () => {
    const app = createRecommendationsApp();
    const agent = await registeredAgent(app, "recommendation@example.com");
    const result = responseSchema
      .extend({
        meta: responseSchema.shape.meta.extend({
          performance: z.object({
            durationMs: z.number(),
            targetLatencyMs: z.number(),
            status: z.enum(["normal", "warning"]),
            candidateCount: z.number(),
            recommendationCount: z.number(),
            candidateCacheHit: z.boolean(),
          }),
        }),
      })
      .parse((await agent.get("/api/recommendations?limit=1").expect(200)).body);

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.offer.id).toBe(parisOffer.id);
    expect(result.data[0]?.score).toBeGreaterThan(0);
    expect(result.meta).toMatchObject({ strategy: "profile", fallback: false });
    expect(result.meta.performance).toMatchObject({ candidateCount: 2, recommendationCount: 1 });
  });

  it("isolates recommendation profiles between users", async () => {
    const app = createRecommendationsApp();
    const alice = await registeredAgent(app, "alice-recommendation@example.com");
    const bob = await registeredAgent(app, "bob-recommendation@example.com");

    expect(
      responseSchema.parse((await alice.get("/api/recommendations?limit=1").expect(200)).body).data[0]
        ?.offer.id,
    ).toBe(parisOffer.id);
    expect(
      responseSchema.parse((await bob.get("/api/recommendations?limit=1").expect(200)).body).data[0]
        ?.offer.id,
    ).toBe(lyonOffer.id);
  });

  it("returns recent offers when the replaceable engine times out", async () => {
    const neverEndingEngine: RecommendationEngine = {
      recommend: () => new Promise(() => undefined),
    };
    const app = createRecommendationsApp(neverEndingEngine, 5);
    const agent = await registeredAgent(app, "recommendation-timeout@example.com");
    const result = responseSchema
      .extend({ meta: responseSchema.shape.meta.extend({ timedOut: z.boolean() }) })
      .parse((await agent.get("/api/recommendations?limit=1").expect(200)).body);

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.score).toBe(0);
    expect(result.meta).toMatchObject({ strategy: "recent_offers", fallback: true, timedOut: true });
  });

  it("returns recent offers when the replaceable engine fails", async () => {
    const failedEngine: RecommendationEngine = {
      recommend: () => Promise.reject(new Error("provider unavailable")),
    };
    const app = createRecommendationsApp(failedEngine);
    const agent = await registeredAgent(app, "recommendation-failure@example.com");
    const result = responseSchema
      .extend({ meta: responseSchema.shape.meta.extend({ timedOut: z.boolean() }) })
      .parse((await agent.get("/api/recommendations?limit=1").expect(200)).body);

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.score).toBe(0);
    expect(result.meta).toMatchObject({
      strategy: "recent_offers",
      fallback: true,
      timedOut: false,
    });
  });

  it("falls back to recent offers for an empty profile", async () => {
    const app = createApp(testEnv, createLogger(testEnv), {
      authRepository,
      recommendationRepository: new MemoryRecommendationRepository(
        [parisOffer, lyonOffer],
        { "1": buildRecommendationProfile({}) },
      ),
    });
    const agent = await registeredAgent(app, "recommendation-empty@example.com");
    const result = responseSchema
      .extend({
        meta: responseSchema.shape.meta.extend({
          profile: z.object({
            completeness: z.literal("empty"),
            score: z.literal(0),
            missingFields: z.array(z.string()),
          }),
        }),
      })
      .parse((await agent.get("/api/recommendations?limit=1").expect(200)).body);

    expect(result.data).toHaveLength(1);
    expect(result.data[0]?.score).toBe(0);
    expect(result.meta).toMatchObject({ strategy: "recent_offers", fallback: true });
  });
});
