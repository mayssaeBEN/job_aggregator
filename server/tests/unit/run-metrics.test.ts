import { describe, expect, it } from "vitest";

import type { MultiSourcePipelineReport } from "../../src/modules/ingestion/multi-source-pipeline.js";
import { buildPipelineMetrics } from "../../src/modules/ingestion/run-metrics.js";

function report(
  overrides: Partial<MultiSourcePipelineReport["totals"]> = {},
  durationMs = 2_000,
): MultiSourcePipelineReport {
  return {
    startedAt: "2026-07-27T08:00:00.000Z",
    finishedAt: "2026-07-27T08:00:02.000Z",
    durationMs,
    sources: [],
    totals: {
      sources: 2,
      succeeded: 2,
      failed: 0,
      collected: 100,
      created: 80,
      updated: 15,
      ignored: 3,
      rejected: 2,
      age: {
        measured: 100,
        missingPublishedAt: 0,
        stale: 5,
        staleRate: 5,
        averageAgeDays: 8,
        oldestAgeDays: 40,
        newestAgeDays: 1,
      },
      ...overrides,
    },
  };
}

describe("pipeline run metrics", () => {
  it("marks a healthy run as normal with volume, duration and age metrics", () => {
    const metrics = buildPipelineMetrics(report());

    expect(metrics.status).toBe("normal");
    expect(metrics.summary).toMatchObject({
      collected: 100,
      rejected: 2,
      rejectionRate: 2,
      durationMs: 2_000,
      averageAgeDays: 8,
      staleRate: 5,
    });
    expect(metrics.recommendations).toEqual([]);
  });

  it("identifies abnormal rejection, latency and stale age", () => {
    const metrics = buildPipelineMetrics(
      report(
        {
          succeeded: 0,
          failed: 2,
          collected: 0,
          created: 0,
          updated: 0,
          ignored: 0,
          rejected: 30,
          age: {
            measured: 30,
            missingPublishedAt: 0,
            stale: 20,
            staleRate: 66.67,
            averageAgeDays: 45,
            oldestAgeDays: 90,
            newestAgeDays: 15,
          },
        },
        75_000,
      ),
    );

    expect(metrics.status).toBe("critical");
    expect(metrics.checks.filter(({ status }) => status !== "normal").map(({ name }) => name)).toEqual([
      "source-health",
      "volume",
      "rejection-rate",
      "duration",
      "offer-age",
      "stale-offers",
    ]);
    expect(metrics.recommendations).toEqual([
      "Inspect source failures and retry the failing adapters",
      "Check source availability before the next scheduled run",
      "Review rejected samples and source mappings",
      "Inspect slow sources, retries and database import time",
      "Refresh stale sources or lower archive retention for old offers",
    ]);
  });
});
