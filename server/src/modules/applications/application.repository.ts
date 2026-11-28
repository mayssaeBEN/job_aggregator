import type { PrismaClient } from "../../generated/prisma/client.js";
import { offerInclude } from "../offers/offer.repository.js";
import type { ApplicationRepository, ApplicationWriteData } from "./application.types.js";

const includeApplication = { jobOffer: { include: offerInclude } } as const;

export class PrismaApplicationRepository implements ApplicationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string) {
    return this.prisma.application.findMany({
      where: { userId },
      include: includeApplication,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    });
  }

  findById(userId: string, applicationId: string) {
    return this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      include: includeApplication,
    });
  }

  async add(userId: string, jobOfferId: string, data: ApplicationWriteData) {
    const offerExists = await this.prisma.jobOffer.findUnique({
      where: { id: jobOfferId },
      select: { id: true },
    });
    if (!offerExists) return null;

    return this.prisma.application.upsert({
      where: { userId_jobOfferId: { userId, jobOfferId } },
      create: { userId, jobOfferId, ...data },
      update: {},
      include: includeApplication,
    });
  }

  async update(userId: string, applicationId: string, data: Partial<ApplicationWriteData>) {
    const owned = await this.findById(userId, applicationId);
    if (!owned) return null;

    return this.prisma.application.update({
      where: { id: applicationId },
      data,
      include: includeApplication,
    });
  }

  async remove(userId: string, applicationId: string) {
    const result = await this.prisma.application.deleteMany({
      where: { id: applicationId, userId },
    });
    return result.count > 0;
  }
}
