import type { NormalizedOffer } from "./ingestion.types.js";

function tokens(value: string) {
  return new Set(value.split(" ").filter((token) => token.length > 1));
}

export function jaccardSimilarity(left: string, right: string) {
  const leftTokens = tokens(left);
  const rightTokens = tokens(right);
  if (leftTokens.size === 0 && rightTokens.size === 0) return 1;

  const intersection = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  return intersection / union;
}

export function isLikelyDuplicate(left: NormalizedOffer, right: NormalizedOffer) {
  if (left.canonicalUrlHash === right.canonicalUrlHash) return true;
  if (
    left.externalId &&
    right.externalId &&
    left.externalId === right.externalId &&
    left.source.name === right.source.name
  ) {
    return true;
  }

  const sameCompany = left.normalizedCompanyName === right.normalizedCompanyName;
  const compatibleLocation =
    left.normalizedLocation === right.normalizedLocation ||
    left.remoteMode === "REMOTE" ||
    right.remoteMode === "REMOTE";

  return (
    sameCompany &&
    compatibleLocation &&
    jaccardSimilarity(left.normalizedTitle, right.normalizedTitle) >= 0.75
  );
}
