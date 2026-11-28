import type { MultiSourcePipelineReport } from "./multi-source-pipeline.js";

export type RunMetricStatus = "normal" | "warning" | "critical";

export type RunMetricCheck = {
  name: string;
  status: RunMetricStatus;
  value: number | null;
  target: string;
};

export type PipelineMetricsOptions = {
  minCollected?: number | undefined;
  maxRejectionRate?: number | undefined;
  maxDurationMs?: number | undefined;
  maxStaleRate?: number | undefined;
  maxAverageAgeDays?: number | undefined;
};

export type PipelineMetricsReport = {
  status: RunMetricStatus;
  summary: {
    sources: number;
    succeeded: number;
    failed: number;
    collected: number;
    rejected: number;
    rejectionRate: number;
    durationMs: number;
    averageAgeDays: number | null;
    staleRate: number;
  };
  checks: RunMetricCheck[];
  recommendations: string[];
};

const DEFAULT_OPTIONS = {
  minCollected: 1,
  maxRejectionRate: 5,
  maxDurationMs: 30_000,
  maxStaleRate: 20,
  maxAverageAgeDays: 30,
} as const;

function percentage(value: number) {
  return Math.round(value * 10_000) / 100;
}

function processedOffers(report: MultiSourcePipelineReport) {
  return (
    report.totals.created +
    report.totals.updated +
    report.totals.ignored +
    report.totals.rejected
  );
}

function statusFromThreshold(value: number, max: number): RunMetricStatus {
  if (value <= max) return "normal";
  if (value <= max * 2) return "warning";
  return "critical";
}

function worstStatus(checks: RunMetricCheck[]): RunMetricStatus {
  if (checks.some(({ status }) => status === "critical")) return "critical";
  if (checks.some(({ status }) => status === "warning")) return "warning";
  return "normal";
}

function sourceStatus(report: MultiSourcePipelineReport): RunMetricStatus {
  if (report.totals.failed === 0) return "normal";
  return report.totals.succeeded > 0 ? "warning" : "critical";
}

export function buildPipelineMetrics(
  report: MultiSourcePipelineReport,
  options: PipelineMetricsOptions = {},
): PipelineMetricsReport {
  const thresholds = {
    minCollected: options.minCollected ?? DEFAULT_OPTIONS.minCollected,
    maxRejectionRate: options.maxRejectionRate ?? DEFAULT_OPTIONS.maxRejectionRate,
    maxDurationMs: options.maxDurationMs ?? DEFAULT_OPTIONS.maxDurationMs,
    maxStaleRate: options.maxStaleRate ?? DEFAULT_OPTIONS.maxStaleRate,
    maxAverageAgeDays: options.maxAverageAgeDays ?? DEFAULT_OPTIONS.maxAverageAgeDays,
  };
  const processed = processedOffers(report);
  const rejectionRate = processed === 0 ? 0 : percentage(report.totals.rejected / processed);
  const age = report.totals.age;
  const checks: RunMetricCheck[] = [
    {
      name: "source-health",
      status: sourceStatus(report),
      value: report.totals.succeeded,
      target: "at least one healthy source and no unexpected source failure",
    },
    {
      name: "volume",
      status: report.totals.collected >= thresholds.minCollected ? "normal" : "critical",
      value: report.totals.collected,
      target: `>= ${thresholds.minCollected} collected offers`,
    },
    {
      name: "rejection-rate",
      status: statusFromThreshold(rejectionRate, thresholds.maxRejectionRate),
      value: rejectionRate,
      target: `<= ${thresholds.maxRejectionRate}% rejected offers`,
    },
    {
      name: "duration",
      status: statusFromThreshold(report.durationMs, thresholds.maxDurationMs),
      value: report.durationMs,
      target: `<= ${thresholds.maxDurationMs} ms`,
    },
    {
      name: "offer-age",
      status:
        age.averageAgeDays === null
          ? "warning"
          : statusFromThreshold(age.averageAgeDays, thresholds.maxAverageAgeDays),
      value: age.averageAgeDays,
      target: `<= ${thresholds.maxAverageAgeDays} average age days`,
    },
    {
      name: "stale-offers",
      status: statusFromThreshold(age.staleRate, thresholds.maxStaleRate),
      value: age.staleRate,
      target: `<= ${thresholds.maxStaleRate}% stale offers`,
    },
  ];
  const recommendations: string[] = [];
  if (checks.some(({ name, status }) => name === "source-health" && status !== "normal")) {
    recommendations.push("Inspect source failures and retry the failing adapters");
  }
  if (checks.some(({ name, status }) => name === "volume" && status !== "normal")) {
    recommendations.push("Check source availability before the next scheduled run");
  }
  if (checks.some(({ name, status }) => name === "rejection-rate" && status !== "normal")) {
    recommendations.push("Review rejected samples and source mappings");
  }
  if (checks.some(({ name, status }) => name === "duration" && status !== "normal")) {
    recommendations.push("Inspect slow sources, retries and database import time");
  }
  if (checks.some(({ name, status }) => ["offer-age", "stale-offers"].includes(name) && status !== "normal")) {
    recommendations.push("Refresh stale sources or lower archive retention for old offers");
  }

  return {
    status: worstStatus(checks),
    summary: {
      sources: report.totals.sources,
      succeeded: report.totals.succeeded,
      failed: report.totals.failed,
      collected: report.totals.collected,
      rejected: report.totals.rejected,
      rejectionRate,
      durationMs: report.durationMs,
      averageAgeDays: age.averageAgeDays,
      staleRate: age.staleRate,
    },
    checks,
    recommendations,
  };
}
