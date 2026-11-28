import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPrismaClient } from "../../src/lib/prisma.js";
import { PrismaIngestionRepository } from "../../src/modules/ingestion/ingestion.repository.js";
import { IngestionService } from "../../src/modules/ingestion/ingestion.service.js";
import { normalizeOffer } from "../../src/modules/ingestion/normalization.js";
import { collectedOfferSchema } from "../../src/modules/ingestion/ingestion.schemas.js";
import { testEnv } from "../helpers/test-env.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const importedOffer = {
  externalId: "ingestion-test-001",
  title: "Ingénieur API TypeScript",
  company: { name: "Ingestion Test Company" },
  location: "Paris",
  contractType: "CDI",
  salaryMin: 50_000,
  salaryMax: 65_000,
  description: "Conception et maintenance des API TypeScript du produit de test.",
  originalUrl: "https://ingestion-test.example/jobs/001",
  source: { name: "Ingestion Test Source", baseUrl: "https://ingestion-test.example" },
  publishedAt: "2026-07-15T08:00:00.000Z",
  skills: [
    { name: "TypeScript", isRequired: true },
    { name: "Node.js", isRequired: true },
  ],
};

describe.skipIf(!databaseUrl)("offer ingestion with MySQL", () => {
  const prisma = createPrismaClient(databaseUrl ?? testEnv.DATABASE_URL);
  const service = new IngestionService(new PrismaIngestionRepository(prisma));
  const normalized = normalizeOffer(collectedOfferSchema.parse(importedOffer));

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.jobOffer.deleteMany({ where: { canonicalUrlHash: normalized.canonicalUrlHash } });
  });

  afterAll(async () => {
    await prisma.jobOffer.deleteMany({ where: { canonicalUrlHash: normalized.canonicalUrlHash } });
    await prisma.source.deleteMany({ where: { name: importedOffer.source.name } });
    await prisma.company.deleteMany({ where: { normalizedName: normalized.normalizedCompanyName } });
    await prisma.$disconnect();
  });

  it("creates then updates the same canonical offer without duplication", async () => {
    await expect(service.import([importedOffer])).resolves.toMatchObject({ created: 1, rejected: 0 });
    await expect(
      service.import([{ ...importedOffer, salaryMax: 70_000 }]),
    ).resolves.toMatchObject({ updated: 1, rejected: 0 });

    const storedOffers = await prisma.jobOffer.findMany({
      where: { canonicalUrlHash: normalized.canonicalUrlHash },
      include: { skills: true },
    });
    expect(storedOffers).toHaveLength(1);
    expect(storedOffers[0]).toMatchObject({ salaryMax: 70_000, externalId: "ingestion-test-001" });
    expect(storedOffers[0]?.skills).toHaveLength(2);
  });
});
