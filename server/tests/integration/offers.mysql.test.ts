import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaOfferRepository } from "../../src/modules/offers/offer.repository.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("job offers API with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const app = createApp(testEnv, createLogger(testEnv), {
    offerRepository: new PrismaOfferRepository(prisma),
  });

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it("reads the seeded offers with their relations", async () => {
    const response = await request(app).get("/api/offers?limit=3").expect(200);
    const body = z
      .object({
        data: z.array(z.object({ id: z.string() })),
        meta: z.object({ total: z.number() }),
      })
      .parse(response.body);

    expect(body.data).toHaveLength(3);
    expect(body.meta.total).toBe(6);
    const detail = await request(app).get(`/api/offers/${body.data[0]!.id}`).expect(200);
    const detailBody = z
      .object({
        data: z.object({
          company: z.object({ name: z.string() }),
          source: z.object({ name: z.string() }),
        }),
      })
      .parse(detail.body);
    expect(detailBody.data.company.name.length).toBeGreaterThan(0);
    expect(detailBody.data.source.name.length).toBeGreaterThan(0);
  });

  it("applies search, relational filters and salary sorting", async () => {
    const filtered = await request(app)
      .get(
        "/api/offers?location=Paris&remote=true&salaryMin=50000&skills=TypeScript&sort=salary_desc",
      )
      .expect(200);
    const body = z
      .object({
        data: z.array(
          z.object({
            location: z.string(),
            salary: z.object({ max: z.number().nullable() }),
          }),
        ),
        meta: z.object({ total: z.number() }),
      })
      .parse(filtered.body);

    expect(body.meta.total).toBeGreaterThan(0);
    expect(body.data.every((offer) => offer.location === "Paris")).toBe(true);
    expect(body.data[0]?.salary.max ?? 0).toBeGreaterThanOrEqual(50_000);

    const searched = await request(app)
      .get("/api/offers?search=TypeScript&sort=relevance")
      .expect(200);
    expect(
      z.object({ meta: z.object({ total: z.number().min(1) }) }).parse(searched.body),
    ).toBeDefined();
  });
});
