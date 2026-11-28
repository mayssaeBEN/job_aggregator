import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { makeOffer, MemoryOfferRepository } from "../helpers/memory-offer-repository.js";
import { testEnv } from "../helpers/test-env.js";

const listResponseSchema = z.object({
  data: z.array(z.unknown()),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
    hasNextPage: z.boolean(),
    hasPreviousPage: z.boolean(),
  }),
});

function createOffersApp(count: number) {
  const offers = Array.from({ length: count }, (_, index) => makeOffer(index + 1));
  return { app: createApp(testEnv, createLogger(testEnv), { offerRepository: new MemoryOfferRepository(offers) }), offers };
}

describe("job offers API", () => {
  it("returns the first page with pagination metadata", async () => {
    const { app } = createOffersApp(25);
    const response = await request(app).get("/api/offers").expect(200);
    const body = listResponseSchema.parse(response.body);

    expect(body.data).toHaveLength(20);
    expect(body.meta).toEqual({
      page: 1,
      limit: 20,
      total: 25,
      totalPages: 2,
      hasNextPage: true,
      hasPreviousPage: false,
    });
  });

  it("returns a later page", async () => {
    const { app } = createOffersApp(25);
    const response = await request(app).get("/api/offers?page=2&limit=10").expect(200);
    const body = listResponseSchema.parse(response.body);

    expect(body.data).toHaveLength(10);
    expect(body.meta).toMatchObject({ page: 2, limit: 10, totalPages: 3 });
  });

  it("returns a clean empty result", async () => {
    const { app } = createOffersApp(0);
    const response = await request(app).get("/api/offers").expect(200);

    expect(response.body).toEqual({
      data: [],
      meta: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });

  it("rejects invalid pagination", async () => {
    const { app } = createOffersApp(1);
    const response = await request(app).get("/api/offers?page=0&limit=101").expect(400);
    expect(response.body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });

  it("combines supported filters", async () => {
    const matching = makeOffer(1, { title: "TypeScript API", salaryMax: 60_000 });
    const excluded = makeOffer(2, {
      company: { id: "10000000-0000-4000-8000-000000000002", name: "Other", logoUrl: null },
      location: "Lyon",
      remoteMode: "ONSITE",
      salaryMax: 40_000,
      skills: [
        {
          isRequired: true,
          skill: { id: "30000000-0000-4000-8000-000000000002", name: "React" },
        },
      ],
    });
    const app = createApp(testEnv, createLogger(testEnv), {
      offerRepository: new MemoryOfferRepository([matching, excluded]),
    });
    const response = await request(app)
      .get(
        "/api/offers?search=typescript&company=acme&location=Paris&contractType=CDI&remote=true&salaryMin=50000&skills=TypeScript&source=Example&sort=salary_desc",
      )
      .expect(200);
    const body = listResponseSchema.parse(response.body);

    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it("combines multi-term search with filters and explains relevance", async () => {
    const strongest = makeOffer(1, {
      title: "TypeScript Backend Engineer",
      location: "Paris",
      remoteMode: "HYBRID",
      description: "Construction d'une API Node.js fiable.",
      skills: [
        {
          isRequired: true,
          skill: { id: "skill-node", name: "Node.js" },
        },
      ],
    });
    const excludedByLocation = makeOffer(2, {
      title: "TypeScript Node.js Engineer",
      location: "Lyon",
    });
    const app = createApp(testEnv, createLogger(testEnv), {
      offerRepository: new MemoryOfferRepository([excludedByLocation, strongest]),
    });

    const response = await request(app)
      .get("/api/offers?search=typescript%20node&location=Paris&remote=true&sort=relevance")
      .expect(200);
    const body = z
      .object({
        data: z.array(
          z.object({
            id: z.string(),
            relevance: z.object({ score: z.number(), reasons: z.array(z.string()) }),
          }),
        ),
      })
      .parse(response.body);

    expect(body.data).toHaveLength(1);
    expect(body.data[0]?.id).toBe(strongest.id);
    expect(body.data[0]?.relevance.score).toBeGreaterThan(0);
    expect(body.data[0]?.relevance.reasons.some((reason) => reason.includes("title: typescript"))).toBe(
      true,
    );
  });

  it("rejects malformed and unsupported filters", async () => {
    const { app } = createOffersApp(1);
    await request(app).get("/api/offers?remote=yes").expect(400);
    await request(app).get("/api/offers?unknown=value").expect(400);
    await request(app).get("/api/offers?skills=,,,,").expect(400);
  });

  it("returns an offer detail with nullable salary values", async () => {
    const offer = makeOffer(1, { salaryMin: null, salaryMax: null });
    const app = createApp(testEnv, createLogger(testEnv), {
      offerRepository: new MemoryOfferRepository([offer]),
    });
    const response = await request(app).get(`/api/offers/${offer.id}`).expect(200);

    expect(response.body).toMatchObject({
      data: {
        id: offer.id,
        salary: { min: null, max: null, currency: "EUR", period: "YEAR" },
        company: { name: "Acme" },
        skills: [{ name: "TypeScript", isRequired: true }],
      },
    });
  });

  it("returns 404 for an unknown offer", async () => {
    const { app } = createOffersApp(0);
    const response = await request(app)
      .get("/api/offers/00000000-0000-4000-8000-999999999999")
      .expect(404);
    expect(response.body).toMatchObject({ error: { code: "OFFER_NOT_FOUND" } });
  });

  it("rejects an invalid offer identifier", async () => {
    const { app } = createOffersApp(0);
    await request(app).get("/api/offers/not-an-id").expect(400);
  });
});
