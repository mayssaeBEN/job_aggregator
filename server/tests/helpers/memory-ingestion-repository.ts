import type {
  IngestionRepository,
  NormalizedOffer,
  UpsertResult,
} from "../../src/modules/ingestion/ingestion.types.js";

export class MemoryIngestionRepository implements IngestionRepository {
  readonly offers: NormalizedOffer[] = [];
  nextResult: UpsertResult = "created";
  failure?: Error;

  upsert(offer: NormalizedOffer): Promise<UpsertResult> {
    if (this.failure) return Promise.reject(this.failure);
    this.offers.push(offer);
    return Promise.resolve(this.nextResult);
  }
}
