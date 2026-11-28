import { serializeOffer } from "../offers/offer.service.js";
import { AppError } from "../../utils/app-error.js";
import type {
  AdminOfferStatus,
  AdminRepository,
  AdminUserRecord,
} from "./admin.types.js";

type PageQuery = { page: number; limit: number };
type OfferPageQuery = PageQuery & { status?: AdminOfferStatus | undefined };

function pagination(page: number, limit: number, total: number) {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1 && totalPages > 0,
  };
}

function serializeUser(user: AdminUserRecord) {
  return {
    ...user,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export class AdminService {
  constructor(private readonly repository: AdminRepository) {}

  async listUsers({ page, limit }: PageQuery) {
    const { users, total } = await this.repository.findUsersPage({
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: users.map(serializeUser),
      meta: pagination(page, limit, total),
    };
  }

  async listOffers({ page, limit, status }: OfferPageQuery) {
    const { offers, total } = await this.repository.findOffersPage({
      skip: (page - 1) * limit,
      take: limit,
      status,
    });
    return {
      data: offers.map(serializeOffer),
      meta: pagination(page, limit, total),
    };
  }

  async updateOfferStatus(id: string, status: AdminOfferStatus) {
    const offer = await this.repository.updateOfferStatus(id, status);
    if (!offer) throw new AppError(404, "OFFER_NOT_FOUND", "Job offer was not found");
    return { data: serializeOffer(offer) };
  }
}
