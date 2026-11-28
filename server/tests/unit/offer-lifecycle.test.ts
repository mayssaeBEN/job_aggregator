import { describe, expect, it } from "vitest";

import {
  archiveCutoffDate,
  decideIngestionLifecycle,
  decideLifecycleMaintenance,
} from "../../src/modules/offers/offer-lifecycle.js";

const now = new Date("2026-07-23T10:00:00.000Z");

describe("offer lifecycle rules", () => {
  it("creates active or expired offers from ingestion dates", () => {
    expect(
      decideIngestionLifecycle({
        expiresAt: new Date("2026-07-24T10:00:00.000Z"),
        now,
      }),
    ).toMatchObject({
      fromStatus: null,
      toStatus: "ACTIVE",
      reason: "CREATED_FROM_INGESTION",
      shouldRecordEvent: true,
    });
    expect(
      decideIngestionLifecycle({
        expiresAt: new Date("2026-07-22T10:00:00.000Z"),
        now,
      }).toStatus,
    ).toBe("EXPIRED");
  });

  it("expires active offers and reactivates refreshed ones", () => {
    expect(
      decideIngestionLifecycle({
        currentStatus: "ACTIVE",
        expiresAt: new Date("2026-07-22T10:00:00.000Z"),
        now,
      }),
    ).toMatchObject({
      fromStatus: "ACTIVE",
      toStatus: "EXPIRED",
      reason: "EXPIRED_BY_DATE",
      shouldRecordEvent: true,
    });
    expect(
      decideIngestionLifecycle({
        currentStatus: "EXPIRED",
        expiresAt: new Date("2026-07-30T10:00:00.000Z"),
        now,
      }),
    ).toMatchObject({
      fromStatus: "EXPIRED",
      toStatus: "ACTIVE",
      reason: "REACTIVATED_BY_SOURCE",
      shouldRecordEvent: true,
    });
  });

  it("keeps archived offers archived when a stale source item is refreshed", () => {
    expect(
      decideIngestionLifecycle({
        currentStatus: "ARCHIVED",
        expiresAt: new Date("2026-07-20T10:00:00.000Z"),
        now,
      }),
    ).toMatchObject({
      fromStatus: "ARCHIVED",
      toStatus: "ARCHIVED",
      shouldRecordEvent: false,
    });
  });

  it("archives expired offers after the retention window", () => {
    expect(archiveCutoffDate(now, 30).toISOString()).toBe("2026-06-23T10:00:00.000Z");
    expect(
      decideLifecycleMaintenance({
        status: "ACTIVE",
        expiresAt: new Date("2026-07-22T10:00:00.000Z"),
        lastSeenAt: now,
        now,
      }),
    ).toMatchObject({ toStatus: "EXPIRED", reason: "EXPIRED_BY_DATE" });
    expect(
      decideLifecycleMaintenance({
        status: "EXPIRED",
        expiresAt: new Date("2026-06-01T10:00:00.000Z"),
        lastSeenAt: new Date("2026-06-20T10:00:00.000Z"),
        now,
      }),
    ).toMatchObject({ toStatus: "ARCHIVED", reason: "ARCHIVED_BY_RETENTION" });
    expect(
      decideLifecycleMaintenance({
        status: "EXPIRED",
        expiresAt: new Date("2026-07-20T10:00:00.000Z"),
        lastSeenAt: now,
        now,
      }),
    ).toBeNull();
  });
});
