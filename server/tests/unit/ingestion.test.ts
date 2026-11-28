import { describe, expect, it } from "vitest";

import { IngestionService } from "../../src/modules/ingestion/ingestion.service.js";
import {
  canonicalizeUrl,
  normalizeOffer,
  normalizeText,
} from "../../src/modules/ingestion/normalization.js";
import { extractSkills } from "../../src/modules/ingestion/skill-extractor.js";
import {
  isLikelyDuplicate,
  jaccardSimilarity,
} from "../../src/modules/ingestion/deduplication.js";
import { collectedOfferSchema } from "../../src/modules/ingestion/ingestion.schemas.js";
import { MemoryIngestionRepository } from "../helpers/memory-ingestion-repository.js";

const validOffer = {
  externalId: "source-123",
  title: "Développeur Node.js",
  company: { name: "Équipe Numérique" },
  location: "Île-de-France",
  contractType: "CDI",
  salaryMin: 45_000,
  salaryMax: 55_000,
  description: "Développement et maintenance d'une API TypeScript moderne.",
  originalUrl: "https://example.com/jobs/123",
  source: { name: "Example Jobs", baseUrl: "https://example.com" },
  publishedAt: "2026-07-14T10:00:00.000Z",
  skills: [{ name: "Node.js", isRequired: true }],
};

describe("offer ingestion", () => {
  it("normalizes text consistently", () => {
    expect(normalizeText("  Île-de-France / ÉTÉ  ")).toBe("ile de france ete");
    expect(
      canonicalizeUrl("https://Example.com/jobs/123/?utm_source=test&b=2&a=1#details"),
    ).toBe("https://example.com/jobs/123?a=1&b=2");
  });

  it("extracts known skills and aliases without partial word matches", () => {
    expect(extractSkills("Backend NodeJS, TypeScript, PostgreSQL et Docker")).toEqual([
      { name: "TypeScript", normalizedName: "typescript", isRequired: false },
      { name: "Node.js", normalizedName: "node.js", isRequired: false },
      { name: "PostgreSQL", normalizedName: "postgresql", isRequired: false },
      { name: "Docker", normalizedName: "docker", isRequired: false },
    ]);
    expect(extractSkills("Nous organisons des ateliers")).not.toContainEqual(
      expect.objectContaining({ name: "Go" }),
    );
  });

  it("detects similar titles from the same company and location", () => {
    const first = normalizeOffer(collectedOfferSchema.parse(validOffer));
    const second = normalizeOffer(
      collectedOfferSchema.parse({
        ...validOffer,
        externalId: "source-456",
        title: "Développeur Node.js Senior",
        originalUrl: "https://example.com/jobs/456",
      }),
    );

    expect(jaccardSimilarity(first.normalizedTitle, second.normalizedTitle)).toBeCloseTo(2 / 3);
    expect(isLikelyDuplicate(first, second)).toBe(false);
    expect(
      isLikelyDuplicate(first, { ...second, normalizedTitle: "developpeur node.js" }),
    ).toBe(true);
  });

  it("ignores a duplicate whose description changed", async () => {
    const repository = new MemoryIngestionRepository();
    const report = await new IngestionService(repository).import([
      validOffer,
      {
        ...validOffer,
        externalId: "source-456",
        description: "Une description différente mais suffisamment longue pour être valide.",
        originalUrl: "https://example.com/jobs/456",
      },
    ]);

    expect(report).toMatchObject({ created: 1, ignored: 1, rejected: 0 });
  });

  it("imports valid offers and ignores duplicates in the same batch", async () => {
    const repository = new MemoryIngestionRepository();
    const offerWithRepeatedSkill = {
      ...validOffer,
      skills: [
        ...validOffer.skills,
        { name: "NODE.JS", isRequired: false },
      ],
    };
    const report = await new IngestionService(repository).import([
      offerWithRepeatedSkill,
      { ...validOffer },
    ]);

    expect(report).toMatchObject({ total: 2, created: 1, updated: 0, ignored: 1, rejected: 0 });
    expect(repository.offers[0]).toMatchObject({
      normalizedTitle: "developpeur node.js",
      normalizedCompanyName: "equipe numerique",
      normalizedLocation: "ile de france",
      skills: [
        { normalizedName: "typescript", isRequired: false },
        { normalizedName: "node.js", isRequired: true },
      ],
    });
    expect(repository.offers[0]?.skills).toHaveLength(2);
  });

  it("counts updates returned by the repository", async () => {
    const repository = new MemoryIngestionRepository();
    repository.nextResult = "updated";
    const report = await new IngestionService(repository).import([validOffer]);
    expect(report).toMatchObject({ created: 0, updated: 1, rejected: 0 });
  });

  it("rejects invalid items without aborting the rest of the batch", async () => {
    const repository = new MemoryIngestionRepository();
    const report = await new IngestionService(repository).import([
      { title: "Incomplete" },
      validOffer,
      { ...validOffer, originalUrl: "https://example.com/jobs/456", salaryMax: 1 },
    ]);

    expect(report).toMatchObject({ total: 3, created: 1, rejected: 2 });
    expect(report.errors).toHaveLength(2);
  });

  it("reports repository failures without exposing the input", async () => {
    const repository = new MemoryIngestionRepository();
    repository.failure = new Error("database unavailable");
    const report = await new IngestionService(repository).import([validOffer]);
    expect(report).toMatchObject({
      rejected: 1,
      errors: [{ index: 0, reason: "Offer could not be persisted" }],
    });
  });
});
