import { normalizeText } from "../ingestion/normalization.js";
import type {
  RecommendationProfile,
  RecommendationProfileField,
  RecommendationProfileSignal,
  RecommendationProfileSignalSource,
} from "./recommendation.types.js";

export type RecommendationProfileOfferSignal = {
  title: string;
  location: string;
  contractType: string;
  salaryMin: number | null;
  salaryMax: number | null;
  remoteMode: string;
  skills: Array<{ skill: { name: string } }>;
};

export type RecommendationProfileInput = {
  explicitSkills?: string[] | undefined;
  preferredLocations?: string[] | undefined;
  contractTypes?: string[] | undefined;
  salaryMin?: number | null | undefined;
  remotePreference?: string | null | undefined;
  keywords?: string[] | undefined;
  userLocation?: string | null | undefined;
  favoriteOffers?: RecommendationProfileOfferSignal[] | undefined;
  applicationOffers?: Array<{
    status: string;
    offer: RecommendationProfileOfferSignal;
  }> | undefined;
};

type MutableSignal = RecommendationProfileSignal;
type SignalBucket = Map<string, MutableSignal>;

const ignoredTitleTerms = new Set([
  "alternance",
  "backend",
  "cdd",
  "cdi",
  "developer",
  "developpeur",
  "engineer",
  "frontend",
  "full",
  "junior",
  "remote",
  "senior",
  "stack",
  "stage",
]);

function addSignal(
  bucket: SignalBucket,
  value: string | null | undefined,
  weight: number,
  source: RecommendationProfileSignalSource,
) {
  if (!value || weight <= 0) return;
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return;

  const existing = bucket.get(normalizedValue);
  if (existing) {
    existing.weight += weight;
    if (!existing.sources.includes(source)) existing.sources.push(source);
    return;
  }

  bucket.set(normalizedValue, {
    value,
    normalizedValue,
    weight,
    sources: [source],
  });
}

function sortedSignals(bucket: SignalBucket) {
  return [...bucket.values()].sort(
    (left, right) =>
      right.weight - left.weight || left.normalizedValue.localeCompare(right.normalizedValue),
  );
}

function values(signals: RecommendationProfileSignal[]) {
  return signals.map(({ value }) => value);
}

function keywordsFromTitle(title: string) {
  return normalizeText(title)
    .split(" ")
    .filter((term) => term.length >= 3 && !ignoredTitleTerms.has(term))
    .slice(0, 4);
}

function addOfferSignals(
  buckets: {
    skills: SignalBucket;
    locations: SignalBucket;
    contractTypes: SignalBucket;
    remoteModes: SignalBucket;
    keywords: SignalBucket;
  },
  offer: RecommendationProfileOfferSignal,
  weights: {
    skill: number;
    location: number;
    contractType: number;
    remoteMode: number;
    keyword: number;
  },
  source: RecommendationProfileSignalSource,
) {
  for (const { skill } of offer.skills) addSignal(buckets.skills, skill.name, weights.skill, source);
  addSignal(buckets.locations, offer.location, weights.location, source);
  addSignal(buckets.contractTypes, offer.contractType, weights.contractType, source);
  if (offer.remoteMode !== "UNSPECIFIED") {
    addSignal(buckets.remoteModes, offer.remoteMode, weights.remoteMode, source);
  }
  for (const keyword of keywordsFromTitle(offer.title)) {
    addSignal(buckets.keywords, keyword, weights.keyword, source);
  }
}

function applicationStrength(status: string) {
  if (status === "ACCEPTED") return 5;
  if (status === "INTERVIEW") return 4;
  if (status === "APPLIED") return 3;
  if (status === "TO_APPLY") return 2;
  return 0;
}

function missingFields(profile: {
  skills: string[];
  preferredLocations: string[];
  contractTypes: string[];
  salaryMin: number | null;
  remotePreference: string | null;
  keywords: string[];
}) {
  const checks: Array<[RecommendationProfileField, boolean]> = [
    ["skills", profile.skills.length > 0],
    ["preferredLocations", profile.preferredLocations.length > 0],
    ["contractTypes", profile.contractTypes.length > 0],
    ["salaryMin", profile.salaryMin !== null],
    ["remotePreference", profile.remotePreference !== null],
    ["keywords", profile.keywords.length > 0],
  ];
  return checks.filter(([_field, present]) => !present).map(([field]) => field);
}

export function buildRecommendationProfile(input: RecommendationProfileInput): RecommendationProfile {
  const buckets = {
    skills: new Map<string, MutableSignal>(),
    locations: new Map<string, MutableSignal>(),
    contractTypes: new Map<string, MutableSignal>(),
    remoteModes: new Map<string, MutableSignal>(),
    keywords: new Map<string, MutableSignal>(),
  };

  for (const skill of input.explicitSkills ?? []) addSignal(buckets.skills, skill, 10, "explicit");
  for (const location of input.preferredLocations ?? []) {
    addSignal(buckets.locations, location, 8, "explicit");
  }
  for (const contractType of input.contractTypes ?? []) {
    addSignal(buckets.contractTypes, contractType, 7, "explicit");
  }
  for (const keyword of input.keywords ?? []) addSignal(buckets.keywords, keyword, 5, "explicit");
  addSignal(buckets.locations, input.userLocation, 4, "user_location");
  if (input.remotePreference && input.remotePreference !== "UNSPECIFIED") {
    addSignal(buckets.remoteModes, input.remotePreference, 6, "explicit");
  }

  for (const offer of input.favoriteOffers ?? []) {
    addOfferSignals(
      buckets,
      offer,
      { skill: 3, location: 2, contractType: 2, remoteMode: 1, keyword: 1 },
      "favorite",
    );
  }
  for (const application of input.applicationOffers ?? []) {
    const strength = applicationStrength(application.status);
    if (strength <= 0) continue;
    addOfferSignals(
      buckets,
      application.offer,
      {
        skill: strength * 2,
        location: strength + 1,
        contractType: strength + 1,
        remoteMode: strength,
        keyword: Math.max(1, strength - 1),
      },
      "application",
    );
  }

  const skillSignals = sortedSignals(buckets.skills);
  const locationSignals = sortedSignals(buckets.locations);
  const contractTypeSignals = sortedSignals(buckets.contractTypes);
  const remoteModeSignals = sortedSignals(buckets.remoteModes);
  const keywordSignals = sortedSignals(buckets.keywords);
  const salaryMin = input.salaryMin ?? null;
  const remotePreference = input.remotePreference ?? remoteModeSignals[0]?.value ?? null;
  const finalProfile = {
    skills: values(skillSignals),
    preferredLocations: values(locationSignals),
    contractTypes: values(contractTypeSignals),
    salaryMin,
    remotePreference,
    keywords: values(keywordSignals),
  };
  const missing = missingFields(finalProfile);
  const score = Math.round(((6 - missing.length) / 6) * 100);

  return {
    ...finalProfile,
    computed: {
      completeness: missing.length === 6 ? "empty" : score < 67 ? "partial" : "ready",
      score,
      missingFields: missing,
      signals: {
        skills: skillSignals,
        locations: locationSignals,
        contractTypes: contractTypeSignals,
        remoteModes: remoteModeSignals,
        keywords: keywordSignals,
        salaryMin: {
          value: salaryMin,
          sources: salaryMin === null ? [] : ["explicit"],
        },
      },
    },
  };
}
