import { createHash } from "node:crypto";

import type { CollectedOffer } from "./ingestion.schemas.js";
import type { NormalizedOffer } from "./ingestion.types.js";
import { extractSkills } from "./skill-extractor.js";
import { enrichOffer } from "./offer-enrichment.js";
import { normalizeText } from "./text-normalization.js";

export { normalizeText } from "./text-normalization.js";

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function canonicalizeUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

export function normalizeOffer(offer: CollectedOffer): NormalizedOffer {
  const enrichedOffer = enrichOffer(offer);
  const normalizedTitle = normalizeText(enrichedOffer.title);
  const normalizedCompanyName = normalizeText(enrichedOffer.company.name);
  const normalizedLocation = normalizeText(enrichedOffer.location);

  const skills = new Map<string, { name: string; normalizedName: string; isRequired: boolean }>();
  const detectedSkills = extractSkills(`${enrichedOffer.title} ${enrichedOffer.description}`);
  for (const skill of [...detectedSkills, ...enrichedOffer.skills]) {
    const normalizedName = normalizeText(skill.name);
    const existing = skills.get(normalizedName);
    skills.set(normalizedName, {
      name: existing?.name ?? skill.name,
      normalizedName,
      isRequired: Boolean(existing?.isRequired || skill.isRequired),
    });
  }

  return {
    ...enrichedOffer,
    normalizedTitle,
    normalizedCompanyName,
    normalizedLocation,
    canonicalUrlHash: sha256(canonicalizeUrl(offer.originalUrl)),
    deduplicationKey: sha256(
      [normalizedTitle, normalizedCompanyName, normalizedLocation].join("|"),
    ),
    skills: [...skills.values()],
  };
}
