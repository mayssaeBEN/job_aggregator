import type { OfferRecord } from "../offers/offer.types.js";

export type FavoriteRecord = {
  createdAt: Date;
  jobOffer: OfferRecord;
};

export interface FavoriteRepository {
  list(userId: string): Promise<FavoriteRecord[]>;
  add(userId: string, jobOfferId: string): Promise<FavoriteRecord | null>;
  remove(userId: string, jobOfferId: string): Promise<void>;
}
