import type { OfferRecord } from "../offers/offer.types.js";

export type RecommendationProfileCompleteness = "empty" | "partial" | "ready";
export type RecommendationProfileField =
  | "skills"
  | "preferredLocations"
  | "contractTypes"
  | "salaryMin"
  | "remotePreference"
  | "keywords";
export type RecommendationProfileSignalSource =
  | "explicit"
  | "user_location"
  | "favorite"
  | "application";

export type RecommendationProfileSignal = {
  value: string;
  normalizedValue: string;
  weight: number;
  sources: RecommendationProfileSignalSource[];
};

export type RecommendationProfile = {
  skills: string[];
  preferredLocations: string[];
  contractTypes: string[];
  salaryMin: number | null;
  remotePreference: string | null;
  keywords: string[];
  computed: {
    completeness: RecommendationProfileCompleteness;
    score: number;
    missingFields: RecommendationProfileField[];
    signals: {
      skills: RecommendationProfileSignal[];
      locations: RecommendationProfileSignal[];
      contractTypes: RecommendationProfileSignal[];
      remoteModes: RecommendationProfileSignal[];
      keywords: RecommendationProfileSignal[];
      salaryMin: { value: number | null; sources: RecommendationProfileSignalSource[] };
    };
  };
};

export type ScoredRecommendation = {
  offer: OfferRecord;
  score: number;
  reasons: string[];
};

export interface RecommendationRepository {
  findProfile(userId: string): Promise<RecommendationProfile | null>;
  findCandidates(limit: number): Promise<OfferRecord[]>;
}

export interface RecommendationEngine {
  recommend(
    profile: RecommendationProfile,
    offers: OfferRecord[],
  ): Promise<ScoredRecommendation[]>;
}
