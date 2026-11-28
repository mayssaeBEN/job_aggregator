import type { MultiSourcePipelineReport } from "./multi-source-pipeline.js";

export type EvaluationCheck = {
  name: string;
  passed: boolean;
  value: number;
  target: string;
};

export type PipelineEvaluation = {
  status: "pass" | "fail";
  checks: EvaluationCheck[];
  rejectionRate: number;
  recommendations: string[];
};

function percentage(value: number) {
  return Math.round(value * 10_000) / 100;
}

export function evaluatePipelineReport(report: MultiSourcePipelineReport): PipelineEvaluation {
  const processed =
    report.totals.created +
    report.totals.updated +
    report.totals.ignored +
    report.totals.rejected;
  const rejectionRate = processed === 0 ? 0 : percentage(report.totals.rejected / processed);
  const checks: EvaluationCheck[] = [
    {
      name: "multi-source",
      passed: report.totals.sources >= 2,
      value: report.totals.sources,
      target: ">= 2 sources configured",
    },
    {
      name: "source-isolation",
      passed: report.totals.failed === 0 || report.totals.succeeded > 0,
      value: report.totals.succeeded,
      target: "at least one healthy source continues after a failure",
    },
    {
      name: "rejection-rate",
      passed: rejectionRate <= 5,
      value: rejectionRate,
      target: "<= 5% rejected offers",
    },
    {
      name: "imported-data",
      passed: report.totals.collected > 0,
      value: report.totals.collected,
      target: "> 0 collected offers",
    },
  ];
  const recommendations: string[] = [];
  if (report.totals.failed > 0) recommendations.push("Inspect failed source errors before the next run");
  if (rejectionRate > 5) recommendations.push("Review source mappings and rejected offer samples");
  if (report.totals.collected === 0) recommendations.push("Verify source availability and pagination");

  return {
    status: checks.every(({ passed }) => passed) ? "pass" : "fail",
    checks,
    rejectionRate,
    recommendations,
  };
}
