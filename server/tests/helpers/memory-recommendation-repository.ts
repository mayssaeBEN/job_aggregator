import type {
  RecommendationProfile,
  RecommendationRepository,
} from "../../src/modules/recommendations/recommendation.types.js";
import type { OfferRecord } from "../../src/modules/offers/offer.types.js";

export class MemoryRecommendationRepository implements RecommendationRepository {
  constructor(
    private readonly offers: OfferRecord[],
    private readonly profiles: Record<string, RecommendationProfile>,
  ) {}

  findProfile(userId: string) {
    return Promise.resolve(this.profiles[userId] ?? null);
  }

  findCandidates(limit: number) {
    return Promise.resolve(
      this.offers
        .filter(({ status }) => status === "ACTIVE")
        .sort((left, right) => right.publishedAt.getTime() - left.publishedAt.getTime())
        .slice(0, limit),
    );
  }
}
