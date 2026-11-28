import { describe, expect, it } from "vitest";

import type { MultiSourcePipelineReport } from "../../src/modules/ingestion/multi-source-pipeline.js";
import { evaluatePipelineReport } from "../../src/modules/ingestion/pipeline-evaluation.js";

function report(overrides: Partial<MultiSourcePipelineReport["totals"]> = {}): MultiSourcePipelineReport {
  return {
    startedAt: "2026-07-22T08:00:00.000Z",
    finishedAt: "2026-07-22T08:00:01.000Z",
    durationMs: 1_000,
    sources: [],
    totals: {
      sources: 2,
      succeeded: 2,
      failed: 0,
      collected: 100,
      created: 90,
      updated: 5,
      ignored: 3,
      rejected: 2,
      age: {
        measured: 100,
        missingPublishedAt: 0,
        stale: 4,
        staleRate: 4,
        averageAgeDays: 8,
        oldestAgeDays: 35,
        newestAgeDays: 1,
      },
      ...overrides,
    },
  };
}

describe("pipeline MVP evaluation", () => {
  it("passes a healthy multi-source run", () => {
    expect(evaluatePipelineReport(report())).toMatchObject({
      status: "pass",
      rejectionRate: 2,
      recommendations: [],
    });
  });

  it("accepts an isolated source failure but reports it for investigation", () => {
    expect(evaluatePipelineReport(report({ succeeded: 1, failed: 1 }))).toMatchObject({
      status: "pass",
      recommendations: ["Inspect failed source errors before the next run"],
    });
  });

  it("fails when every source is unavailable or rejection exceeds the threshold", () => {
    const evaluation = evaluatePipelineReport(
      report({ succeeded: 0, failed: 2, collected: 0, created: 0, updated: 0, ignored: 0, rejected: 10 }),
    );
    expect(evaluation.status).toBe("fail");
    expect(evaluation.checks.filter(({ passed }) => !passed).map(({ name }) => name)).toEqual([
      "source-isolation",
      "rejection-rate",
      "imported-data",
    ]);
  });
});
