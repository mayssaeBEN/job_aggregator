import type { CollectedOffer } from "../ingestion.schemas.js";
import { cleanDescription } from "../description-cleaner.js";

export function stripHtml(value: string) {
  return cleanDescription(value);
}

export function mapContractType(value: string): CollectedOffer["contractType"] {
  const normalized = value.toLowerCase();
  if (/intern|stage/.test(normalized)) return "INTERNSHIP";
  if (/apprentice|alternance/.test(normalized)) return "APPRENTICESHIP";
  if (/freelance|contractor/.test(normalized)) return "FREELANCE";
  if (/temporary|temporaire|interim/.test(normalized)) return "TEMPORARY";
  if (/part.time|cdd|fixed/.test(normalized)) return "CDD";
  if (/full.time|permanent|cdi/.test(normalized)) return "CDI";
  return "OTHER";
}

export function safeDescription(value: string, title: string) {
  const description = stripHtml(value);
  return description.length >= 20
    ? description
    : `${title}. Description non fournie par la source d'origine.`;
}
