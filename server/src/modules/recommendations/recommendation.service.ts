import { AppError } from "../../utils/app-error.js";
import { serializeOffer } from "../offers/offer.service.js";
import type {
  RecommendationEngine,
  RecommendationProfile,
  RecommendationRepository,
  ScoredRecommendation,
} from "./recommendation.types.js";

class RecommendationTimeoutError extends Error {}

type RecommendationServiceOptions = {
  candidateCacheTtlMs?: number | undefined;
  clock?: (() => number) | undefined;
  candidateLimit?: number | undefined;
  targetLatencyMs?: number | undefined;
};

type CandidateCacheEntry = {
  expiresAtMs: number;
  candidates: ScoredRecommendation["offer"][];
};

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(() => reject(new RecommendationTimeoutError()), timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function serialize(recommendation: ScoredRecommendation) {
  return {
    score: recommendation.score,
    reasons: recommendation.reasons,
    offer: serializeOffer(recommendation.offer),
  };
}

function profileMeta(profile: RecommendationProfile) {
  return {
    completeness: profile.computed.completeness,
    score: profile.computed.score,
    missingFields: profile.computed.missingFields,
  };
}

function performanceMeta(input: {
  startedAtMs: number;
  finishedAtMs: number;
  targetLatencyMs: number;
  candidateCount: number;
  recommendationCount: number;
  candidateCacheHit: boolean;
}) {
  const durationMs = Math.max(0, Math.round(input.finishedAtMs - input.startedAtMs));
  return {
    durationMs,
    targetLatencyMs: input.targetLatencyMs,
    status: durationMs <= input.targetLatencyMs ? "normal" : "warning",
    candidateCount: input.candidateCount,
    recommendationCount: input.recommendationCount,
    candidateCacheHit: input.candidateCacheHit,
  };
}

function recentOfferFallback(
  candidates: ScoredRecommendation["offer"][],
  limit: number,
  reason: string,
) {
  return candidates.slice(0, limit).map((offer) => ({
    offer,
    score: 0,
    reasons: [reason],
  }));
}

export class RecommendationService {
  private candidateCache: CandidateCacheEntry | null = null;
  private readonly candidateCacheTtlMs: number;
  private readonly clock: () => number;
  private readonly candidateLimit: number;
  private readonly targetLatencyMs: number;

  constructor(
    private readonly repository: RecommendationRepository,
    private readonly engine: RecommendationEngine,
    private readonly timeoutMs = 1_000,
    options: RecommendationServiceOptions = {},
  ) {
    this.candidateCacheTtlMs = options.candidateCacheTtlMs ?? 30_000;
    this.clock = options.clock ?? Date.now;
    this.candidateLimit = options.candidateLimit ?? 100;
    this.targetLatencyMs = options.targetLatencyMs ?? 250;
  }

  private async findCandidateOffers() {
    const now = this.clock();
    if (
      this.candidateCacheTtlMs > 0 &&
      this.candidateCache &&
      this.candidateCache.expiresAtMs > now
    ) {
      return { candidates: this.candidateCache.candidates, cacheHit: true };
    }

    const candidates = await this.repository.findCandidates(this.candidateLimit);
    if (this.candidateCacheTtlMs > 0) {
      this.candidateCache = {
        candidates,
        expiresAtMs: now + this.candidateCacheTtlMs,
      };
    }
    return { candidates, cacheHit: false };
  }

  async list(userId: string, limit: number) {
    const startedAtMs = this.clock();
    const [profile, candidateResult] = await Promise.all([
      this.repository.findProfile(userId),
      this.findCandidateOffers(),
    ]);
    if (!profile) throw new AppError(404, "PROFILE_NOT_FOUND", "Profile was not found");
    const candidates = candidateResult.candidates;

    if (profile.computed.completeness === "empty") {
      const fallback = recentOfferFallback(
        candidates,
        limit,
        "Profil vide : offre récente proposée en attendant des préférences",
      );
      return {
        data: fallback.map(serialize),
        meta: {
          strategy: "recent_offers",
          fallback: true,
          total: fallback.length,
          profile: profileMeta(profile),
          performance: performanceMeta({
            startedAtMs,
            finishedAtMs: this.clock(),
            targetLatencyMs: this.targetLatencyMs,
            candidateCount: candidates.length,
            recommendationCount: fallback.length,
            candidateCacheHit: candidateResult.cacheHit,
          }),
        },
      };
    }

    try {
      const recommendations = await withTimeout(
        this.engine.recommend(profile, candidates),
        this.timeoutMs,
      );
      if (recommendations.length === 0 && profile.computed.completeness === "partial") {
        const fallback = recentOfferFallback(
          candidates,
          limit,
          "Profil partiel : offre récente proposée pour compléter les signaux",
        );
        return {
          data: fallback.map(serialize),
          meta: {
            strategy: "recent_offers",
            fallback: true,
            total: fallback.length,
            profile: profileMeta(profile),
            performance: performanceMeta({
              startedAtMs,
              finishedAtMs: this.clock(),
              targetLatencyMs: this.targetLatencyMs,
              candidateCount: candidates.length,
              recommendationCount: fallback.length,
              candidateCacheHit: candidateResult.cacheHit,
            }),
          },
        };
      }
      const limitedRecommendations = recommendations.slice(0, limit);
      return {
        data: limitedRecommendations.map(serialize),
        meta: {
          strategy: "profile",
          fallback: false,
          total: recommendations.length,
          profile: profileMeta(profile),
          performance: performanceMeta({
            startedAtMs,
            finishedAtMs: this.clock(),
            targetLatencyMs: this.targetLatencyMs,
            candidateCount: candidates.length,
            recommendationCount: limitedRecommendations.length,
            candidateCacheHit: candidateResult.cacheHit,
          }),
        },
      };
    } catch (error) {
      const fallback = recentOfferFallback(
        candidates,
        limit,
        "Offre récente proposée en solution de repli",
      );
      return {
        data: fallback.map(serialize),
        meta: {
          strategy: "recent_offers",
          fallback: true,
          timedOut: error instanceof RecommendationTimeoutError,
          total: fallback.length,
          profile: profileMeta(profile),
          performance: performanceMeta({
            startedAtMs,
            finishedAtMs: this.clock(),
            targetLatencyMs: this.targetLatencyMs,
            candidateCount: candidates.length,
            recommendationCount: fallback.length,
            candidateCacheHit: candidateResult.cacheHit,
          }),
        },
      };
    }
  }
}
