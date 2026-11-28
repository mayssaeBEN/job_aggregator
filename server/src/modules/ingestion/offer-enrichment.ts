import type { CollectedOffer } from "./ingestion.schemas.js";
import { normalizeText } from "./text-normalization.js";

const ANNUAL_SALARY_FACTORS: Record<CollectedOffer["salaryPeriod"], number> = {
  YEAR: 1,
  MONTH: 12,
  DAY: 218,
  HOUR: 1_820,
};

const LOCATION_ALIASES = new Map<string, string>([
  ["idf", "Île-de-France"],
  ["ile de france", "Île-de-France"],
  ["paris france", "Paris"],
  ["lyon france", "Lyon"],
  ["bordeaux france", "Bordeaux"],
  ["nantes france", "Nantes"],
  ["berlin germany", "Berlin"],
  ["berlin deutschland", "Berlin"],
  ["london united kingdom", "London"],
  ["london uk", "London"],
  ["anywhere", "Remote"],
  ["remote", "Remote"],
  ["remote worldwide", "Remote"],
  ["worldwide", "Remote"],
  ["teletravail", "Remote"],
]);

function annualSalary(value: number | null, period: CollectedOffer["salaryPeriod"]) {
  return value === null ? null : Math.round(value * ANNUAL_SALARY_FACTORS[period]);
}

export function annualizeSalary(offer: Pick<CollectedOffer, "salaryMin" | "salaryMax" | "salaryPeriod">) {
  return {
    salaryMin: annualSalary(offer.salaryMin, offer.salaryPeriod),
    salaryMax: annualSalary(offer.salaryMax, offer.salaryPeriod),
    salaryPeriod: "YEAR" as const,
  };
}

export function canonicalizeLocation(value: string) {
  const cleaned = value
    .trim()
    .replace(/\s*[,/|]\s*/g, " ")
    .replace(/\s+/g, " ");
  return LOCATION_ALIASES.get(normalizeText(cleaned)) ?? cleaned;
}

export function inferRemoteMode(
  offer: Pick<CollectedOffer, "title" | "location" | "description" | "remoteMode">,
): CollectedOffer["remoteMode"] {
  if (offer.remoteMode !== "UNSPECIFIED") return offer.remoteMode;

  const location = normalizeText(offer.location);
  const searchable = normalizeText(`${offer.title} ${offer.location} ${offer.description}`);

  if (
    /\b(hybrid|hybride|teletravail partiel|remote partiel|remote days?)\b/.test(searchable)
  ) {
    return "HYBRID";
  }
  if (/\b(onsite|on site|sur site|presentiel|sans teletravail|no remote)\b/.test(searchable)) {
    return "ONSITE";
  }
  if (
    LOCATION_ALIASES.get(location) === "Remote" ||
    /\b(fully remote|full remote|remote only|100 remote|teletravail complet)\b/.test(searchable)
  ) {
    return "REMOTE";
  }

  return "UNSPECIFIED";
}

export function enrichOffer(offer: CollectedOffer): CollectedOffer {
  const salary = annualizeSalary(offer);
  return {
    ...offer,
    ...salary,
    location: canonicalizeLocation(offer.location),
    remoteMode: inferRemoteMode(offer),
  };
}
