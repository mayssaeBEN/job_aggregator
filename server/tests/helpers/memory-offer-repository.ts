import type {
  OfferPageOptions,
  OfferRecord,
  OfferRepository,
} from "../../src/modules/offers/offer.types.js";
import { normalizeText } from "../../src/modules/ingestion/normalization.js";
import { rankSearchResults, searchTerms } from "../../src/modules/offers/search-ranking.js";

export function makeOffer(index = 1, overrides: Partial<OfferRecord> = {}): OfferRecord {
  const date = new Date(`2026-07-${String(Math.min(index, 28)).padStart(2, "0")}T10:00:00.000Z`);
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    title: `Offer ${index}`,
    location: "Paris",
    contractType: "CDI",
    salaryMin: 40_000,
    salaryMax: 50_000,
    salaryCurrency: "EUR",
    salaryPeriod: "YEAR",
    remoteMode: "HYBRID",
    description: `Description ${index}`,
    originalUrl: `https://jobs.example.com/${index}`,
    publishedAt: date,
    expiresAt: null,
    status: "ACTIVE",
    createdAt: date,
    updatedAt: date,
    company: { id: "10000000-0000-4000-8000-000000000001", name: "Acme", logoUrl: null },
    source: { id: "20000000-0000-4000-8000-000000000001", name: "Example Jobs" },
    skills: [
      {
        isRequired: true,
        skill: { id: "30000000-0000-4000-8000-000000000001", name: "TypeScript" },
      },
    ],
    ...overrides,
  };
}

export class MemoryOfferRepository implements OfferRepository {
  constructor(private readonly offers: OfferRecord[]) {}

  findPage(options: OfferPageOptions) {
    const { skip, take } = options;
    let activeOffers = this.offers.filter((offer) => offer.status === "ACTIVE");
    if (options.search) {
      const terms = searchTerms(options.search);
      activeOffers = activeOffers.filter((offer) => {
        const searchable = normalizeText(
          `${offer.title} ${offer.description} ${offer.company.name} ${offer.skills
            .map(({ skill }) => skill.name)
            .join(" ")}`,
        );
        return terms.every((term) => searchable.includes(term));
      });
    }
    if (options.company) {
      const company = normalizeText(options.company);
      activeOffers = activeOffers.filter((offer) =>
        normalizeText(offer.company.name).includes(company),
      );
    }
    if (options.location) {
      const location = normalizeText(options.location);
      activeOffers = activeOffers.filter((offer) => normalizeText(offer.location).includes(location));
    }
    if (options.contractType) {
      activeOffers = activeOffers.filter((offer) => offer.contractType === options.contractType);
    }
    if (options.remote !== undefined) {
      activeOffers = activeOffers.filter((offer) =>
        options.remote
          ? ["REMOTE", "HYBRID"].includes(offer.remoteMode)
          : offer.remoteMode === "ONSITE",
      );
    }
    if (options.salaryMin !== undefined) {
      const minimumSalary = options.salaryMin;
      activeOffers = activeOffers.filter(
        (offer) => (offer.salaryMax ?? offer.salaryMin ?? -1) >= minimumSalary,
      );
    }
    if (options.skills) {
      const requiredSkills = options.skills.map(normalizeText);
      activeOffers = activeOffers.filter((offer) => {
        const offerSkills = offer.skills.map(({ skill }) => normalizeText(skill.name));
        return requiredSkills.every((skill) => offerSkills.includes(skill));
      });
    }
    if (options.source) {
      const source = normalizeText(options.source);
      activeOffers = activeOffers.filter((offer) =>
        normalizeText(offer.source.name).includes(source),
      );
    }
    activeOffers.sort((left, right) => {
      if (options.sort === "relevance" && options.search) {
        const rankedIds = rankSearchResults(activeOffers, options.search).map(({ offer }) => offer.id);
        return rankedIds.indexOf(left.id) - rankedIds.indexOf(right.id);
      }
      if (options.sort === "date_asc") {
        return left.publishedAt.getTime() - right.publishedAt.getTime();
      }
      if (options.sort === "salary_asc") {
        return (left.salaryMin ?? Infinity) - (right.salaryMin ?? Infinity);
      }
      if (options.sort === "salary" || options.sort === "salary_desc") {
        return (right.salaryMax ?? -1) - (left.salaryMax ?? -1);
      }
      return right.publishedAt.getTime() - left.publishedAt.getTime();
    });
    return Promise.resolve({
      offers: activeOffers.slice(skip, skip + take),
      total: activeOffers.length,
    });
  }

  findById(id: string) {
    return Promise.resolve(this.offers.find((offer) => offer.id === id) ?? null);
  }
}
