import { normalizeText } from "../ingestion/normalization.js";
import type { OfferRecord } from "./offer.types.js";

export type SearchRanking = {
  offer: OfferRecord;
  score: number;
  reasons: string[];
};

const WEIGHTS = {
  title: 5,
  skills: 4,
  company: 2,
  description: 1,
  recent: 2,
} as const;

export function searchTerms(query: string) {
  return [...new Set(normalizeText(query).split(" ").filter((term) => term.length > 1))];
}

function matchedTerms(terms: string[], value: string) {
  const normalizedValue = normalizeText(value);
  return terms.filter((term) => normalizedValue.includes(term));
}

export function scoreSearchResult(
  offer: OfferRecord,
  query: string,
  now = new Date(),
): SearchRanking {
  const terms = searchTerms(query);
  const matches = {
    title: matchedTerms(terms, offer.title),
    skills: matchedTerms(terms, offer.skills.map(({ skill }) => skill.name).join(" ")),
    company: matchedTerms(terms, offer.company.name),
    description: matchedTerms(terms, offer.description),
  };
  const reasons: string[] = [];
  let score = 0;

  for (const [field, fieldMatches] of Object.entries(matches)) {
    if (fieldMatches.length === 0) continue;
    const weight = WEIGHTS[field as keyof typeof matches];
    score += fieldMatches.length * weight;
    reasons.push(`${field}: ${fieldMatches.join(", ")}`);
  }

  const ageInDays = Math.max(0, (now.getTime() - offer.publishedAt.getTime()) / 86_400_000);
  if (score > 0 && ageInDays <= 7) {
    score += WEIGHTS.recent;
    reasons.push("offre publiée depuis moins de 7 jours");
  }

  return { offer, score, reasons };
}

export function rankSearchResults(offers: OfferRecord[], query: string, now = new Date()) {
  return offers
    .map((offer) => scoreSearchResult(offer, query, now))
    .filter(({ score }) => score > 0)
    .sort(
      (left, right) =>
        right.score - left.score ||
        right.offer.publishedAt.getTime() - left.offer.publishedAt.getTime(),
    );
}
