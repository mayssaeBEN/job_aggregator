export const offerLifecycleStatuses = ["ACTIVE", "EXPIRED", "ARCHIVED"] as const;
export type OfferLifecycleStatus = (typeof offerLifecycleStatuses)[number];

export const offerLifecycleReasons = [
  "CREATED_FROM_INGESTION",
  "REFRESHED_FROM_SOURCE",
  "EXPIRED_BY_DATE",
  "ARCHIVED_BY_RETENTION",
  "REACTIVATED_BY_SOURCE",
] as const;
export type OfferLifecycleReason = (typeof offerLifecycleReasons)[number];

export const DEFAULT_ARCHIVE_RETENTION_DAYS = 30;

const DAY_IN_MS = 86_400_000;

export type OfferLifecycleTransition = {
  fromStatus: OfferLifecycleStatus | null;
  toStatus: OfferLifecycleStatus;
  reason: OfferLifecycleReason;
  shouldRecordEvent: boolean;
};

export type OfferLifecycleMaintenanceInput = {
  status: OfferLifecycleStatus;
  expiresAt: Date | null;
  lastSeenAt: Date;
  now?: Date | undefined;
  archiveAfterDays?: number | undefined;
};

function statusFromExpiration(expiresAt: Date | null, now: Date): OfferLifecycleStatus {
  return expiresAt && expiresAt <= now ? "EXPIRED" : "ACTIVE";
}

export function decideIngestionLifecycle(input: {
  currentStatus?: OfferLifecycleStatus | null | undefined;
  expiresAt: Date | null;
  now?: Date | undefined;
}): OfferLifecycleTransition {
  const fromStatus = input.currentStatus ?? null;
  const nextStatus = statusFromExpiration(input.expiresAt, input.now ?? new Date());

  if (!fromStatus) {
    return {
      fromStatus,
      toStatus: nextStatus,
      reason: "CREATED_FROM_INGESTION",
      shouldRecordEvent: true,
    };
  }

  if (fromStatus === "ARCHIVED" && nextStatus === "EXPIRED") {
    return {
      fromStatus,
      toStatus: "ARCHIVED",
      reason: "REFRESHED_FROM_SOURCE",
      shouldRecordEvent: false,
    };
  }

  if (fromStatus !== nextStatus) {
    return {
      fromStatus,
      toStatus: nextStatus,
      reason: nextStatus === "EXPIRED" ? "EXPIRED_BY_DATE" : "REACTIVATED_BY_SOURCE",
      shouldRecordEvent: true,
    };
  }

  return {
    fromStatus,
    toStatus: nextStatus,
    reason: "REFRESHED_FROM_SOURCE",
    shouldRecordEvent: false,
  };
}

export function archiveCutoffDate(now = new Date(), archiveAfterDays = DEFAULT_ARCHIVE_RETENTION_DAYS) {
  return new Date(now.getTime() - archiveAfterDays * DAY_IN_MS);
}

export function decideLifecycleMaintenance(
  input: OfferLifecycleMaintenanceInput,
): OfferLifecycleTransition | null {
  const now = input.now ?? new Date();

  if (input.status === "ACTIVE" && input.expiresAt && input.expiresAt <= now) {
    return {
      fromStatus: "ACTIVE",
      toStatus: "EXPIRED",
      reason: "EXPIRED_BY_DATE",
      shouldRecordEvent: true,
    };
  }

  if (input.status === "EXPIRED") {
    const referenceDate = input.expiresAt ?? input.lastSeenAt;
    if (referenceDate <= archiveCutoffDate(now, input.archiveAfterDays)) {
      return {
        fromStatus: "EXPIRED",
        toStatus: "ARCHIVED",
        reason: "ARCHIVED_BY_RETENTION",
        shouldRecordEvent: true,
      };
    }
  }

  return null;
}
