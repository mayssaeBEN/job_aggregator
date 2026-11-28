import type { PrismaClient } from "../../generated/prisma/client.js";
import {
  JobOfferLifecycleReason,
  JobOfferStatus,
} from "../../generated/prisma/client.js";
import {
  DEFAULT_ARCHIVE_RETENTION_DAYS,
  decideLifecycleMaintenance,
  type OfferLifecycleReason,
  type OfferLifecycleStatus,
} from "./offer-lifecycle.js";

export type OfferLifecycleMaintenanceReport = {
  inspected: number;
  expired: number;
  archived: number;
};

function prismaStatus(status: OfferLifecycleStatus) {
  return JobOfferStatus[status];
}

function prismaReason(reason: OfferLifecycleReason) {
  return JobOfferLifecycleReason[reason];
}

export class PrismaOfferLifecycleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async maintain(now = new Date(), archiveAfterDays = DEFAULT_ARCHIVE_RETENTION_DAYS) {
    const candidates = await this.prisma.jobOffer.findMany({
      where: {
        OR: [
          { status: JobOfferStatus.ACTIVE, expiresAt: { lte: now } },
          { status: JobOfferStatus.EXPIRED },
        ],
      },
      select: { id: true, status: true, expiresAt: true, lastSeenAt: true },
    });

    const report: OfferLifecycleMaintenanceReport = {
      inspected: candidates.length,
      expired: 0,
      archived: 0,
    };

    for (const candidate of candidates) {
      const transition = decideLifecycleMaintenance({
        status: candidate.status,
        expiresAt: candidate.expiresAt,
        lastSeenAt: candidate.lastSeenAt,
        now,
        archiveAfterDays,
      });
      if (!transition) continue;

      await this.prisma.$transaction([
        this.prisma.jobOffer.update({
          where: { id: candidate.id },
          data: { status: prismaStatus(transition.toStatus) },
        }),
        this.prisma.jobOfferLifecycleEvent.create({
          data: {
            jobOfferId: candidate.id,
            fromStatus: prismaStatus(transition.fromStatus ?? candidate.status),
            toStatus: prismaStatus(transition.toStatus),
            reason: prismaReason(transition.reason),
            occurredAt: now,
          },
        }),
      ]);

      if (transition.toStatus === "EXPIRED") report.expired += 1;
      if (transition.toStatus === "ARCHIVED") report.archived += 1;
    }

    return report;
  }
}
