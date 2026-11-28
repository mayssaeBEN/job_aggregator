import { AppError } from "../../utils/app-error.js";
import { serializeOffer } from "../offers/offer.service.js";
import type { FavoriteRecord, FavoriteRepository } from "./favorite.types.js";

function serializeFavorite(favorite: FavoriteRecord) {
  return {
    favoritedAt: favorite.createdAt.toISOString(),
    offer: serializeOffer(favorite.jobOffer),
  };
}

export class FavoriteService {
  constructor(private readonly repository: FavoriteRepository) {}

  async list(userId: string) {
    const favorites = await this.repository.list(userId);
    return { data: favorites.map(serializeFavorite) };
  }

  async add(userId: string, jobOfferId: string) {
    const favorite = await this.repository.add(userId, jobOfferId);
    if (!favorite) throw new AppError(404, "OFFER_NOT_FOUND", "Job offer was not found");
    return { data: serializeFavorite(favorite) };
  }

  remove(userId: string, jobOfferId: string) {
    return this.repository.remove(userId, jobOfferId);
  }
}
