import type { CollectedOffer } from "./ingestion.schemas.js";

export type NormalizedOffer = Omit<CollectedOffer, "skills"> & {
  normalizedTitle: string;
  normalizedCompanyName: string;
  normalizedLocation: string;
  canonicalUrlHash: string;
  deduplicationKey: string;
  skills: Array<{ name: string; normalizedName: string; isRequired: boolean }>;
};

export type UpsertResult = "created" | "updated";

export interface IngestionRepository {
  upsert(offer: NormalizedOffer): Promise<UpsertResult>;
}

export type IngestionReport = {
  total: number;
  created: number;
  updated: number;
  ignored: number;
  rejected: number;
  errors: Array<{ index: number; reason: string }>;
};
