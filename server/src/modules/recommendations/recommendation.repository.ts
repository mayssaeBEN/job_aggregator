import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import { ApplicationStatus, JobOfferStatus } from "../../generated/prisma/client.js";
import { offerInclude } from "../offers/offer.repository.js";
import { buildRecommendationProfile } from "./recommendation-profile.js";
import type { RecommendationRepository } from "./recommendation.types.js";

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const profileOfferSelect = {
  title: true,
  location: true,
  contractType: true,
  salaryMin: true,
  salaryMax: true,
  remoteMode: true,
  skills: {
    select: {
      skill: { select: { name: true } },
    },
  },
} satisfies Prisma.JobOfferSelect;

export class PrismaRecommendationRepository implements RecommendationRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        location: true,
        skills: { select: { skill: { select: { name: true } } } },
        preference: true,
        favorites: { select: { jobOffer: { select: profileOfferSelect } } },
        applications: {
          where: { status: { not: ApplicationStatus.REJECTED } },
          select: {
            status: true,
            jobOffer: { select: profileOfferSelect },
          },
        },
      },
    });
    if (!user) return null;
    return buildRecommendationProfile({
      explicitSkills: user.skills.map(({ skill }) => skill.name),
      preferredLocations: stringArray(user.preference?.preferredLocations),
      contractTypes: stringArray(user.preference?.contractTypes),
      salaryMin: user.preference?.salaryMin ?? null,
      remotePreference: user.preference?.remotePreference ?? null,
      keywords: stringArray(user.preference?.keywords),
      userLocation: user.location,
      favoriteOffers: user.favorites.map(({ jobOffer }) => jobOffer),
      applicationOffers: user.applications.map(({ status, jobOffer }) => ({ status, offer: jobOffer })),
    });
  }

  findCandidates(limit: number) {
    return this.prisma.jobOffer.findMany({
      where: { status: JobOfferStatus.ACTIVE },
      include: offerInclude,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  }
}
