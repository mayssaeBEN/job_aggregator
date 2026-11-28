import type { PrismaClient } from "../../generated/prisma/client.js";
import {
  JobOfferLifecycleReason,
  JobOfferStatus,
} from "../../generated/prisma/client.js";
import { IngestionConflictError } from "./ingestion.errors.js";
import type { IngestionRepository, NormalizedOffer } from "./ingestion.types.js";
import {
  decideIngestionLifecycle,
  type OfferLifecycleReason,
  type OfferLifecycleStatus,
  type OfferLifecycleTransition,
} from "../offers/offer-lifecycle.js";

function prismaStatus(status: OfferLifecycleStatus) {
  return JobOfferStatus[status];
}

function prismaReason(reason: OfferLifecycleReason) {
  return JobOfferLifecycleReason[reason];
}

function lifecycleEvent(transition: OfferLifecycleTransition, now: Date, offer: NormalizedOffer) {
  return {
    fromStatus: transition.fromStatus ? prismaStatus(transition.fromStatus) : null,
    toStatus: prismaStatus(transition.toStatus),
    reason: prismaReason(transition.reason),
    metadata: {
      source: offer.source.name,
      externalId: offer.externalId ?? null,
      originalUrl: offer.originalUrl,
    },
    occurredAt: now,
  };
}

export class PrismaIngestionRepository implements IngestionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  upsert(offer: NormalizedOffer) {
    return this.prisma.$transaction(async (transaction) => {
      const now = new Date();
      const company = await transaction.company.upsert({
        where: { normalizedName: offer.normalizedCompanyName },
        update: {
          name: offer.company.name,
          ...(offer.company.websiteUrl ? { websiteUrl: offer.company.websiteUrl } : {}),
          ...(offer.company.logoUrl ? { logoUrl: offer.company.logoUrl } : {}),
        },
        create: {
          name: offer.company.name,
          normalizedName: offer.normalizedCompanyName,
          websiteUrl: offer.company.websiteUrl ?? null,
          logoUrl: offer.company.logoUrl ?? null,
        },
      });
      const source = await transaction.source.upsert({
        where: { name: offer.source.name },
        update: { baseUrl: offer.source.baseUrl, lastSyncedAt: now },
        create: { name: offer.source.name, baseUrl: offer.source.baseUrl, lastSyncedAt: now },
      });
      const skills = await Promise.all(
        offer.skills.map((skill) =>
          transaction.skill.upsert({
            where: { normalizedName: skill.normalizedName },
            update: { name: skill.name },
            create: { name: skill.name, normalizedName: skill.normalizedName },
          }),
        ),
      );
      const matches = await transaction.jobOffer.findMany({
        where: {
          OR: [
            { canonicalUrlHash: offer.canonicalUrlHash },
            { deduplicationKey: offer.deduplicationKey },
            ...(offer.externalId ? [{ sourceId: source.id, externalId: offer.externalId }] : []),
          ],
        },
        select: { id: true, status: true },
        take: 2,
      });
      if (matches.length > 1) {
        throw new IngestionConflictError("Conflicting duplicate offers require manual review");
      }

      const lifecycle = decideIngestionLifecycle({
        currentStatus: matches[0]?.status,
        expiresAt: offer.expiresAt,
        now,
      });
      const data = {
        title: offer.title,
        normalizedTitle: offer.normalizedTitle,
        companyId: company.id,
        location: offer.location,
        normalizedLocation: offer.normalizedLocation,
        contractType: offer.contractType,
        salaryMin: offer.salaryMin,
        salaryMax: offer.salaryMax,
        salaryCurrency: offer.salaryCurrency,
        salaryPeriod: offer.salaryPeriod,
        remoteMode: offer.remoteMode,
        description: offer.description,
        originalUrl: offer.originalUrl,
        canonicalUrlHash: offer.canonicalUrlHash,
        deduplicationKey: offer.deduplicationKey,
        sourceId: source.id,
        publishedAt: offer.publishedAt,
        expiresAt: offer.expiresAt,
        lastSeenAt: now,
        status: prismaStatus(lifecycle.toStatus),
      } as const;
      const skillLinks = skills.map((skill, index) => ({
        skillId: skill.id,
        isRequired: offer.skills[index]?.isRequired ?? false,
      }));

      if (matches[0]) {
        await transaction.jobOffer.update({
          where: { id: matches[0].id },
          data: {
            ...data,
            ...(offer.externalId ? { externalId: offer.externalId } : {}),
            skills: { deleteMany: {}, create: skillLinks },
            ...(lifecycle.shouldRecordEvent
              ? { lifecycleEvents: { create: lifecycleEvent(lifecycle, now, offer) } }
              : {}),
          },
        });
        return "updated";
      }

      await transaction.jobOffer.create({
        data: {
          ...data,
          externalId: offer.externalId ?? null,
          skills: { create: skillLinks },
          lifecycleEvents: { create: lifecycleEvent(lifecycle, now, offer) },
        },
      });
      return "created";
    });
  }
}
