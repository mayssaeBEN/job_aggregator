import { describe, expect, it } from "vitest";

import { buildDataQualityReport } from "../../src/modules/ingestion/data-quality.js";
import { collectedOfferSchema } from "../../src/modules/ingestion/ingestion.schemas.js";
import { normalizeOffer } from "../../src/modules/ingestion/normalization.js";

const now = new Date("2026-07-20T12:00:00.000Z");

describe("data quality report", () => {
  it("measures completeness, freshness and source distribution", () => {
    const complete = normalizeOffer(
      collectedOfferSchema.parse({
        title: "Développeur TypeScript",
        company: { name: "Acme" },
        location: "Paris",
        contractType: "CDI",
        salaryMin: 45_000,
        salaryMax: null,
        remoteMode: "HYBRID",
        description: "Développement d'une API TypeScript moderne et maintenable.",
        originalUrl: "https://example.com/jobs/1",
        source: { name: "Example", baseUrl: "https://example.com" },
        publishedAt: "2026-07-18T12:00:00.000Z",
      }),
    );
    const incomplete = normalizeOffer(
      collectedOfferSchema.parse({
        title: "Assistant administratif",
        company: { name: "Example Corp" },
        location: "Lyon",
        contractType: "OTHER",
        remoteMode: "UNSPECIFIED",
        description: "Gestion administrative et suivi quotidien des dossiers clients.",
        originalUrl: "https://example.com/jobs/2",
        source: { name: "Example", baseUrl: "https://example.com" },
        publishedAt: "2026-05-01T12:00:00.000Z",
        expiresAt: "2026-06-01T12:00:00.000Z",
      }),
    );

    expect(buildDataQualityReport([complete, incomplete], now)).toEqual({
      total: 2,
      completenessRate: 75,
      missingSalary: 1,
      unspecifiedRemoteMode: 1,
      unspecifiedContractType: 1,
      expired: 1,
      stale: 1,
      averageAgeDays: 41,
      sources: { Example: 2 },
    });
  });

  it("returns a clean report for an empty dataset", () => {
    expect(buildDataQualityReport([], now)).toMatchObject({
      total: 0,
      completenessRate: 100,
      averageAgeDays: null,
    });
  });
});
