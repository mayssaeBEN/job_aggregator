import { collectedOfferSchema } from "./ingestion.schemas.js";
import { IngestionConflictError } from "./ingestion.errors.js";
import type {
  IngestionReport,
  IngestionRepository,
  NormalizedOffer,
} from "./ingestion.types.js";
import { normalizeOffer } from "./normalization.js";
import { isLikelyDuplicate } from "./deduplication.js";

function errorMessage(error: unknown) {
  return error instanceof IngestionConflictError
    ? error.message
    : "Offer could not be persisted";
}

export class IngestionService {
  constructor(private readonly repository: IngestionRepository) {}

  async import(items: unknown[]): Promise<IngestionReport> {
    const report: IngestionReport = {
      total: items.length,
      created: 0,
      updated: 0,
      ignored: 0,
      rejected: 0,
      errors: [],
    };
    const batchKeys = new Set<string>();
    const acceptedOffers: NormalizedOffer[] = [];

    for (const [index, item] of items.entries()) {
      const parsed = collectedOfferSchema.safeParse(item);
      if (!parsed.success) {
        report.rejected += 1;
        report.errors.push({
          index,
          reason: parsed.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join(", "),
        });
        continue;
      }

      const offer = normalizeOffer(parsed.data);
      if (
        batchKeys.has(offer.canonicalUrlHash) ||
        batchKeys.has(offer.deduplicationKey) ||
        acceptedOffers.some((acceptedOffer) => isLikelyDuplicate(acceptedOffer, offer))
      ) {
        report.ignored += 1;
        continue;
      }
      batchKeys.add(offer.canonicalUrlHash);
      batchKeys.add(offer.deduplicationKey);
      acceptedOffers.push(offer);

      try {
        const result = await this.repository.upsert(offer);
        report[result] += 1;
      } catch (error) {
        report.rejected += 1;
        report.errors.push({ index, reason: errorMessage(error) });
      }
    }

    return report;
  }
}
