import type { NormalizedOffer } from "./ingestion.types.js";

export type DataQualityReport = {
  total: number;
  completenessRate: number;
  missingSalary: number;
  unspecifiedRemoteMode: number;
  unspecifiedContractType: number;
  expired: number;
  stale: number;
  averageAgeDays: number | null;
  sources: Record<string, number>;
};

function percentage(value: number) {
  return Math.round(value * 10_000) / 100;
}

export function buildDataQualityReport(
  offers: NormalizedOffer[],
  now = new Date(),
  staleAfterDays = 30,
): DataQualityReport {
  let completeFields = 0;
  let missingSalary = 0;
  let unspecifiedRemoteMode = 0;
  let unspecifiedContractType = 0;
  let expired = 0;
  let stale = 0;
  let totalAgeDays = 0;
  const sources: Record<string, number> = {};

  for (const offer of offers) {
    const hasSalary = offer.salaryMin !== null || offer.salaryMax !== null;
    if (!hasSalary) missingSalary += 1;
    if (offer.remoteMode === "UNSPECIFIED") unspecifiedRemoteMode += 1;
    if (offer.contractType === "OTHER") unspecifiedContractType += 1;
    if (offer.expiresAt && offer.expiresAt <= now) expired += 1;

    const ageDays = Math.max(0, (now.getTime() - offer.publishedAt.getTime()) / 86_400_000);
    totalAgeDays += ageDays;
    if (ageDays > staleAfterDays) stale += 1;

    completeFields += Number(Boolean(offer.title));
    completeFields += Number(Boolean(offer.company.name));
    completeFields += Number(Boolean(offer.location));
    completeFields += Number(Boolean(offer.description));
    completeFields += Number(hasSalary);
    completeFields += Number(offer.remoteMode !== "UNSPECIFIED");
    completeFields += Number(offer.contractType !== "OTHER");
    completeFields += Number(offer.skills.length > 0);
    sources[offer.source.name] = (sources[offer.source.name] ?? 0) + 1;
  }

  const measuredFields = offers.length * 8;
  return {
    total: offers.length,
    completenessRate: measuredFields === 0 ? 100 : percentage(completeFields / measuredFields),
    missingSalary,
    unspecifiedRemoteMode,
    unspecifiedContractType,
    expired,
    stale,
    averageAgeDays:
      offers.length === 0 ? null : Math.round((totalAgeDays / offers.length) * 10) / 10,
    sources,
  };
}
