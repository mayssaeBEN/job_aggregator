import { cleanDescription } from "../ingestion/description-cleaner.js";
import { normalizeText } from "../ingestion/text-normalization.js";

export type DatasetLanguage = "fr" | "en" | "unknown";

export type AiDatasetOffer = {
  id: string;
  title: string;
  description: string;
  location: string;
  contractType: string;
  remoteMode: string;
  company: { name: string };
  skills: Array<{ skill: { name: string } }>;
};

export type AcceptedDatasetItem = {
  status: "accepted";
  offerId: string;
  language: DatasetLanguage;
  text: string;
  metadata: {
    title: string;
    company: string;
    location: string;
    contractType: string;
    remoteMode: string;
    skills: string[];
  };
};

export type RejectedDatasetItem = {
  status: "rejected";
  offerId: string;
  reason: "DESCRIPTION_EMPTY" | "DESCRIPTION_TOO_SHORT" | "LANGUAGE_UNDETERMINED";
};

export type AiDatasetItem = AcceptedDatasetItem | RejectedDatasetItem;

const FRENCH_MARKERS = new Set([
  "avec",
  "dans",
  "des",
  "et",
  "nous",
  "pour",
  "poste",
  "une",
  "vous",
  "votre",
]);
const ENGLISH_MARKERS = new Set([
  "and",
  "for",
  "our",
  "role",
  "the",
  "this",
  "to",
  "we",
  "with",
  "you",
]);

export function detectDatasetLanguage(value: string): DatasetLanguage {
  const normalized = normalizeText(value);
  const terms = normalized.split(" ");
  let french = 0;
  let english = 0;
  for (const term of terms) {
    if (FRENCH_MARKERS.has(term)) french += 1;
    if (ENGLISH_MARKERS.has(term)) english += 1;
  }
  if (/[àâçéèêëîïôùûüÿœ]/i.test(value)) french += 2;
  if (french === 0 && english === 0) return "unknown";
  if (french === english) return "unknown";
  return french > english ? "fr" : "en";
}

export function buildAiDatasetItem(offer: AiDatasetOffer): AiDatasetItem {
  const description = cleanDescription(offer.description);
  if (!description) {
    return { status: "rejected", offerId: offer.id, reason: "DESCRIPTION_EMPTY" };
  }
  if (description.length < 40) {
    return { status: "rejected", offerId: offer.id, reason: "DESCRIPTION_TOO_SHORT" };
  }

  const language = detectDatasetLanguage(description);
  if (language === "unknown") {
    return { status: "rejected", offerId: offer.id, reason: "LANGUAGE_UNDETERMINED" };
  }

  return {
    status: "accepted",
    offerId: offer.id,
    language,
    text: `${offer.title}\n${description}`,
    metadata: {
      title: offer.title,
      company: offer.company.name,
      location: offer.location,
      contractType: offer.contractType,
      remoteMode: offer.remoteMode,
      skills: offer.skills.map(({ skill }) => skill.name),
    },
  };
}

export function buildAiDataset(offers: AiDatasetOffer[]) {
  const items = offers.map(buildAiDatasetItem);
  const accepted = items.filter((item): item is AcceptedDatasetItem => item.status === "accepted");
  const rejected = items.filter((item): item is RejectedDatasetItem => item.status === "rejected");
  return {
    items,
    accepted,
    rejected,
    report: {
      total: items.length,
      accepted: accepted.length,
      rejected: rejected.length,
      languages: {
        fr: accepted.filter(({ language }) => language === "fr").length,
        en: accepted.filter(({ language }) => language === "en").length,
      },
      rejectionReasons: rejected.reduce<Record<string, number>>((reasons, item) => {
        reasons[item.reason] = (reasons[item.reason] ?? 0) + 1;
        return reasons;
      }, {}),
    },
  };
}
