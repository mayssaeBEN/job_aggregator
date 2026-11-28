import { normalizeText } from "../ingestion/normalization.js";
import type { OfferRecord } from "../offers/offer.types.js";
import type {
  RecommendationEngine,
  RecommendationProfile,
  RecommendationProfileSignal,
  ScoredRecommendation,
} from "./recommendation.types.js";

const DAY_IN_MS = 86_400_000;

type Contribution = {
  score: number;
  reason: string;
};

function findSignal(signals: RecommendationProfileSignal[], target: string) {
  const normalizedTarget = normalizeText(target);
  return signals.find(({ normalizedValue }) => normalizedValue === normalizedTarget) ?? null;
}

function weightedSignalScore(signal: RecommendationProfileSignal, base: number, divisor: number, max: number) {
  return Math.min(max, base + Math.ceil(signal.weight / divisor));
}

function offerSkillNames(offer: OfferRecord) {
  return offer.skills.map(({ skill }) => skill.name).join(" ");
}

function includesAnyNormalized(values: string[], targets: string[]) {
  const normalizedValues = new Set(values.map(normalizeText));
  return targets.some((target) => normalizedValues.has(normalizeText(target)));
}

function hasRemoteLocationPreference(profile: RecommendationProfile) {
  return includesAnyNormalized(profile.preferredLocations, ["remote", "teletravail", "télétravail"]);
}

function recencyScore(offer: OfferRecord, now: Date) {
  const ageInDays = Math.max(0, (now.getTime() - offer.publishedAt.getTime()) / DAY_IN_MS);
  if (ageInDays <= 7) return 4;
  if (ageInDays <= 14) return 2;
  if (ageInDays <= 30) return 1;
  return 0;
}

function skillContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution | null {
  const matched: string[] = [];
  let score = 0;

  for (const { skill, isRequired } of offer.skills) {
    const signal = findSignal(profile.computed.signals.skills, skill.name);
    if (!signal) continue;
    matched.push(skill.name);
    score += weightedSignalScore(signal, 5, 2, 12) + (isRequired ? 2 : 0);
  }

  if (score === 0) return null;
  return {
    score,
    reason: `Compétences alignées : ${matched.join(", ")}`,
  };
}

function locationContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution | null {
  const signal = findSignal(profile.computed.signals.locations, offer.location);
  if (signal) {
    return {
      score: weightedSignalScore(signal, 4, 2, 10),
      reason: `Localisation prioritaire : ${offer.location}`,
    };
  }

  if (hasRemoteLocationPreference(profile) && ["REMOTE", "HYBRID"].includes(offer.remoteMode)) {
    return {
      score: 4,
      reason: `Localisation compatible avec le télétravail : ${offer.remoteMode}`,
    };
  }

  return null;
}

function contractContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution | null {
  const signal = findSignal(profile.computed.signals.contractTypes, offer.contractType);
  if (!signal) return null;
  return {
    score: weightedSignalScore(signal, 4, 2, 9),
    reason: `Contrat compatible : ${offer.contractType}`,
  };
}

function salaryContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution | null {
  if (profile.salaryMin === null) return null;
  const offerBestSalary = offer.salaryMax ?? offer.salaryMin ?? Number.NEGATIVE_INFINITY;
  if (offerBestSalary < profile.salaryMin) return null;

  const guaranteedMinimum = offer.salaryMin ?? offer.salaryMax ?? Number.NEGATIVE_INFINITY;
  return {
    score: guaranteedMinimum >= profile.salaryMin ? 6 : 4,
    reason: `Salaire compatible avec le minimum de ${profile.salaryMin} €`,
  };
}

function remoteContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution | null {
  if (profile.remotePreference === null || profile.remotePreference === "UNSPECIFIED") return null;
  const signal =
    findSignal(profile.computed.signals.remoteModes, profile.remotePreference) ??
    ({
      value: profile.remotePreference,
      normalizedValue: normalizeText(profile.remotePreference),
      weight: 3,
      sources: ["explicit"],
    } satisfies RecommendationProfileSignal);

  if (offer.remoteMode === profile.remotePreference) {
    return {
      score: weightedSignalScore(signal, 4, 3, 8),
      reason: `Télétravail compatible : ${offer.remoteMode}`,
    };
  }

  if (profile.remotePreference === "REMOTE" && offer.remoteMode === "HYBRID") {
    return { score: 3, reason: "Télétravail partiel compatible : HYBRID" };
  }
  if (profile.remotePreference === "HYBRID" && offer.remoteMode === "REMOTE") {
    return { score: 3, reason: "Télétravail élargi compatible : REMOTE" };
  }

  return null;
}

function keywordContribution(profile: RecommendationProfile, offer: OfferRecord): Contribution[] {
  const title = normalizeText(`${offer.title} ${offerSkillNames(offer)}`);
  const description = normalizeText(offer.description);
  const titleMatches: string[] = [];
  const descriptionMatches: string[] = [];
  let titleScore = 0;
  let descriptionScore = 0;

  for (const signal of profile.computed.signals.keywords.slice(0, 8)) {
    if (title.includes(signal.normalizedValue)) {
      titleMatches.push(signal.value);
      titleScore += weightedSignalScore(signal, 3, 3, 7);
      continue;
    }
    if (description.includes(signal.normalizedValue)) {
      descriptionMatches.push(signal.value);
      descriptionScore += weightedSignalScore(signal, 1, 4, 4);
    }
  }

  return [
    ...(titleScore > 0
      ? [{ score: titleScore, reason: `Titre proche du profil : ${titleMatches.join(", ")}` }]
      : []),
    ...(descriptionScore > 0
      ? [{ score: descriptionScore, reason: `Description compatible : ${descriptionMatches.join(", ")}` }]
      : []),
  ];
}

export function scoreRecommendationOffer(
  profile: RecommendationProfile,
  offer: OfferRecord,
  now = new Date(),
): ScoredRecommendation {
  const contributions = [
    skillContribution(profile, offer),
    locationContribution(profile, offer),
    contractContribution(profile, offer),
    salaryContribution(profile, offer),
    remoteContribution(profile, offer),
    ...keywordContribution(profile, offer),
  ].filter((contribution): contribution is Contribution => contribution !== null);

  let score = contributions.reduce((total, contribution) => total + contribution.score, 0);
  const reasons = contributions.map(({ reason }) => reason);
  const freshness = score > 0 ? recencyScore(offer, now) : 0;
  if (freshness > 0) {
    score += freshness;
    reasons.push("Offre récente");
  }

  return { offer, score: Math.min(100, score), reasons };
}

export class LocalRecommendationEngine implements RecommendationEngine {
  constructor(private readonly now: () => Date = () => new Date()) {}

  recommend(profile: RecommendationProfile, offers: OfferRecord[]) {
    const now = this.now();
    return Promise.resolve(
      offers
        .map((offer) => scoreRecommendationOffer(profile, offer, now))
        .filter(({ score }) => score > 0)
        .sort(
          (left, right) =>
            right.score - left.score ||
            right.offer.publishedAt.getTime() - left.offer.publishedAt.getTime() ||
            right.offer.id.localeCompare(left.offer.id),
        ),
    );
  }
}
