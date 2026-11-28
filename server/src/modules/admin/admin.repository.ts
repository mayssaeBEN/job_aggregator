import type { PrismaClient } from "../../generated/prisma/client.js";
import { JobOfferStatus } from "../../generated/prisma/client.js";
import { offerInclude } from "../offers/offer.repository.js";
import type {
  AdminOfferPageOptions,
  AdminOfferStatus,
  AdminPageOptions,
  AdminRepository,
} from "./admin.types.js";

export class PrismaAdminRepository implements AdminRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUsersPage({ skip, take }: AdminPageOptions) {
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: {
          id: true,
          email: true,
          name: true,
          location: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take,
      }),
      this.prisma.user.count(),
    ]);

    return { users, total };
  }

  async findOffersPage({ skip, take, status }: AdminOfferPageOptions) {
    const where = status ? { status: JobOfferStatus[status] } : {};
    const [offers, total] = await this.prisma.$transaction([
      this.prisma.jobOffer.findMany({
        where,
        include: offerInclude,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip,
        take,
      }),
      this.prisma.jobOffer.count({ where }),
    ]);

    return { offers, total };
  }

  async updateOfferStatus(id: string, status: AdminOfferStatus) {
    const existing = await this.prisma.jobOffer.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return null;

    return this.prisma.jobOffer.update({
      where: { id },
      data: { status: JobOfferStatus[status] },
      include: offerInclude,
    });
  }
}
