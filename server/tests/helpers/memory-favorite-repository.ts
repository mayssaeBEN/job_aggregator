import type {
  FavoriteRecord,
  FavoriteRepository,
} from "../../src/modules/favorites/favorite.types.js";
import type { OfferRecord } from "../../src/modules/offers/offer.types.js";

export class MemoryFavoriteRepository implements FavoriteRepository {
  private readonly favorites = new Map<string, FavoriteRecord>();

  constructor(private readonly offers: OfferRecord[]) {}

  list(userId: string) {
    return Promise.resolve(
      [...this.favorites.entries()]
        .filter(([key]) => key.startsWith(`${userId}:`))
        .map(([, favorite]) => favorite)
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()),
    );
  }

  add(userId: string, jobOfferId: string) {
    const offer = this.offers.find(({ id }) => id === jobOfferId);
    if (!offer) return Promise.resolve(null);

    const key = `${userId}:${jobOfferId}`;
    const existing = this.favorites.get(key);
    if (existing) return Promise.resolve(existing);

    const favorite = { createdAt: new Date(), jobOffer: offer };
    this.favorites.set(key, favorite);
    return Promise.resolve(favorite);
  }

  remove(userId: string, jobOfferId: string) {
    this.favorites.delete(`${userId}:${jobOfferId}`);
    return Promise.resolve();
  }
}
