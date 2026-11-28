import { describe, expect, it } from "vitest";

import { collectedOfferSchema } from "../../src/modules/ingestion/ingestion.schemas.js";
import {
  annualizeSalary,
  canonicalizeLocation,
  enrichOffer,
  inferRemoteMode,
} from "../../src/modules/ingestion/offer-enrichment.js";
import { normalizeOffer } from "../../src/modules/ingestion/normalization.js";

const baseOffer = collectedOfferSchema.parse({
  title: "Backend Engineer",
  company: { name: "Example" },
  location: "Paris, France",
  contractType: "CDI",
  description: "Développement et maintenance d'une plateforme backend moderne.",
  originalUrl: "https://example.com/jobs/backend",
  source: { name: "Example", baseUrl: "https://example.com" },
  publishedAt: "2026-07-24T08:00:00.000Z",
});

describe("job offer enrichment", () => {
  it("converts monthly, daily and hourly salaries to annual values", () => {
    expect(annualizeSalary({ salaryMin: 3_000, salaryMax: 4_000, salaryPeriod: "MONTH" })).toEqual({
      salaryMin: 36_000,
      salaryMax: 48_000,
      salaryPeriod: "YEAR",
    });
    expect(annualizeSalary({ salaryMin: 250, salaryMax: null, salaryPeriod: "DAY" })).toEqual({
      salaryMin: 54_500,
      salaryMax: null,
      salaryPeriod: "YEAR",
    });
    expect(annualizeSalary({ salaryMin: 30, salaryMax: 40, salaryPeriod: "HOUR" })).toEqual({
      salaryMin: 54_600,
      salaryMax: 72_800,
      salaryPeriod: "YEAR",
    });
  });

  it("canonicalizes common locations without damaging unknown values", () => {
    expect(canonicalizeLocation(" Paris, France ")).toBe("Paris");
    expect(canonicalizeLocation("IDF")).toBe("Île-de-France");
    expect(canonicalizeLocation("Worldwide")).toBe("Remote");
    expect(canonicalizeLocation("Aix-en-Provence")).toBe("Aix-en-Provence");
  });

  it("infers remote, hybrid and onsite modes while preserving explicit source data", () => {
    expect(
      inferRemoteMode({ ...baseOffer, location: "Worldwide", remoteMode: "UNSPECIFIED" }),
    ).toBe("REMOTE");
    expect(
      inferRemoteMode({
        ...baseOffer,
        description: "Poste hybride avec télétravail partiel.",
        remoteMode: "UNSPECIFIED",
      }),
    ).toBe("HYBRID");
    expect(
      inferRemoteMode({
        ...baseOffer,
        description: "Travail sur site, sans télétravail.",
        remoteMode: "UNSPECIFIED",
      }),
    ).toBe("ONSITE");
    expect(inferRemoteMode({ ...baseOffer, remoteMode: "REMOTE" })).toBe("REMOTE");
  });

  it("enriches values before computing normalized filter fields", () => {
    const enriched = enrichOffer({
      ...baseOffer,
      salaryMin: 3_500,
      salaryMax: 4_500,
      salaryPeriod: "MONTH",
      description: "Poste full remote pour développer une plateforme backend moderne.",
    });
    const normalized = normalizeOffer({
      ...baseOffer,
      salaryMin: 3_500,
      salaryMax: 4_500,
      salaryPeriod: "MONTH",
      description: "Poste full remote pour développer une plateforme backend moderne.",
    });

    expect(enriched).toMatchObject({
      location: "Paris",
      salaryMin: 42_000,
      salaryMax: 54_000,
      salaryPeriod: "YEAR",
      remoteMode: "REMOTE",
    });
    expect(normalized).toMatchObject({
      normalizedLocation: "paris",
      salaryMin: 42_000,
      salaryMax: 54_000,
      salaryPeriod: "YEAR",
      remoteMode: "REMOTE",
    });
  });
});
