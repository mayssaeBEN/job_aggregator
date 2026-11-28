import type { PrismaClient } from "../../generated/prisma/client.js";
import { offerInclude } from "../offers/offer.repository.js";
import type { FavoriteRepository } from "./favorite.types.js";

export class PrismaFavoriteRepository implements FavoriteRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string) {
    return this.prisma.favorite.findMany({
      where: { userId },
      include: { jobOffer: { include: offerInclude } },
      orderBy: [{ createdAt: "desc" }, { jobOfferId: "desc" }],
    });
  }

  async add(userId: string, jobOfferId: string) {
    const offerExists = await this.prisma.jobOffer.findUnique({
      where: { id: jobOfferId },
      select: { id: true },
    });
    if (!offerExists) return null;

    return this.prisma.favorite.upsert({
      where: { userId_jobOfferId: { userId, jobOfferId } },
      create: { userId, jobOfferId },
      update: {},
      include: { jobOffer: { include: offerInclude } },
    });
  }

  async remove(userId: string, jobOfferId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId, jobOfferId } });
  }
}
