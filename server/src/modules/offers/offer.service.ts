import { AppError } from "../../utils/app-error.js";
import type { OfferListQuery, OfferRecord, OfferRepository } from "./offer.types.js";
import { rankSearchResults } from "./search-ranking.js";

export function serializeOffer(offer: OfferRecord) {
  return {
    id: offer.id,
    title: offer.title,
    company: offer.company,
    location: offer.location,
    contractType: offer.contractType,
    salary: {
      min: offer.salaryMin,
      max: offer.salaryMax,
      currency: offer.salaryCurrency,
      period: offer.salaryPeriod,
    },
    remoteMode: offer.remoteMode,
    description: offer.description,
    originalUrl: offer.originalUrl,
    source: offer.source,
    skills: offer.skills.map(({ skill, isRequired }) => ({ ...skill, isRequired })),
    publishedAt: offer.publishedAt.toISOString(),
    expiresAt: offer.expiresAt?.toISOString() ?? null,
    status: offer.status,
    createdAt: offer.createdAt.toISOString(),
    updatedAt: offer.updatedAt.toISOString(),
  };
}

export class OfferService {
  constructor(private readonly repository: OfferRepository) {}

  async list(query: OfferListQuery) {
    const { page, limit, ...filters } = query;
    const { offers, total } = await this.repository.findPage({
      ...filters,
      skip: (page - 1) * limit,
      take: limit,
    });
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    const rankedOffers =
      query.sort === "relevance" && query.search
        ? rankSearchResults(offers, query.search)
        : null;
    return {
      data: rankedOffers
        ? rankedOffers.map(({ offer, score, reasons }) => ({
            ...serializeOffer(offer),
            relevance: { score, reasons },
          }))
        : offers.map(serializeOffer),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1 && totalPages > 0,
      },
    };
  }

  async getById(id: string) {
    const offer = await this.repository.findById(id);
    if (!offer) throw new AppError(404, "OFFER_NOT_FOUND", "Job offer was not found");
    return { data: serializeOffer(offer) };
  }
}
