import { z } from "zod";

import type { CollectedOfferInput } from "../ingestion.schemas.js";
import type { SourceAdapter } from "../source-collector.js";
import { mapContractType, safeDescription, stripHtml } from "./adapter-utils.js";

const API_BASE_URL = "https://epi-api.welovedevs.com";
const PAGE_SIZE = 100;

const optionalString = z.string().nullable().optional();
const optionalNumber = z.number().nullable().optional();

const weloveDevsJobSchema = z.object({
  id: optionalString,
  objectID: optionalString,
  title: z.string().min(1),
  description: optionalString,
  descriptionPreview: optionalString,
  rawDescription: optionalString,
  url: optionalString,
  seoAlias: optionalString,
  createdAt: optionalNumber,
  publishDate: optionalNumber,
  lastUpdate: optionalNumber,
  contractTypes: z.array(z.string()).default([]),
  formattedPlaces: z.array(z.string()).default([]),
  logoUrl: optionalString,
  skillsList: z
    .array(
      z.object({
        name: z.string().min(1),
        value: z.number().optional(),
      }),
    )
    .default([]),
  smallCompany: z
    .object({
      companyName: optionalString,
      url: optionalString,
    })
    .nullable()
    .optional(),
  details: z
    .object({
      acceptRemote: optionalString,
      locale: optionalString,
      remotePolicy: z
        .object({
          daysPerWeek: optionalNumber,
          frequency: optionalString,
        })
        .nullable()
        .optional(),
      salary: z
        .object({
          currency: optionalString,
          min: optionalNumber,
          max: optionalNumber,
          maxPerYear: optionalNumber,
          recurrence: optionalString,
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

const weloveDevsResponseSchema = z.object({
  totalCount: z.number().int().nonnegative(),
  values: z.array(weloveDevsJobSchema),
});

function safeUrl(value: string | null | undefined, fallbackPath: string) {
  if (value) {
    try {
      return new URL(value, "https://welovedevs.com").toString();
    } catch {
      // The source URL is optional; use a stable public fallback below.
    }
  }
  return new URL(fallbackPath, "https://welovedevs.com").toString();
}

function timestamp(value: number | null | undefined) {
  if (!value) return null;
  const absolute = Math.abs(value);
  const milliseconds =
    absolute >= 100_000_000_000_000_000
      ? value / 1_000_000
      : absolute >= 100_000_000_000_000
        ? value / 1_000
        : absolute < 100_000_000_000
          ? value * 1_000
          : value;
  const date = new Date(milliseconds);
  return Number.isNaN(date.getTime()) ? null : date;
}

function salaryPeriod(value: string | null | undefined): CollectedOfferInput["salaryPeriod"] {
  const normalized = value?.toLowerCase() ?? "";
  if (/month|mois/.test(normalized)) return "MONTH";
  if (/day|jour/.test(normalized)) return "DAY";
  if (/hour|heure/.test(normalized)) return "HOUR";
  return "YEAR";
}

function salaryCurrency(value: string | null | undefined) {
  const normalized = value?.trim().toUpperCase() ?? "";
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "EUR";
}

function remoteMode(job: z.infer<typeof weloveDevsJobSchema>): CollectedOfferInput["remoteMode"] {
  const frequency = job.details?.remotePolicy?.frequency?.toLowerCase() ?? "";
  const acceptRemote = job.details?.acceptRemote?.toLowerCase() ?? "";
  const daysPerWeek = job.details?.remotePolicy?.daysPerWeek ?? 0;

  if (/full|total|remote/.test(frequency) || /full|total/.test(acceptRemote)) return "REMOTE";
  if (daysPerWeek > 0 || /partial|hybrid|yes|oui/.test(`${frequency} ${acceptRemote}`)) {
    return "HYBRID";
  }
  if (/no|non|never/.test(acceptRemote)) return "ONSITE";
  return "UNSPECIFIED";
}

export function createWeloveDevsAdapter(apiKey: string): SourceAdapter<CollectedOfferInput> {
  const normalizedApiKey = apiKey.trim();
  if (!normalizedApiKey) throw new Error("WELOVEDEVS_API_KEY is required");

  return {
    name: "WeLoveDevs",
    buildUrl(cursor) {
      const page = cursor ? Number.parseInt(cursor, 10) : 0;
      const url = new URL("/v1", API_BASE_URL);
      url.searchParams.set("page", String(Number.isInteger(page) && page >= 0 ? page : 0));
      url.searchParams.set("size", String(PAGE_SIZE));
      return url;
    },
    buildRequestInit() {
      return { headers: { "X-API-Key": normalizedApiKey } };
    },
    parsePage(payload, cursor) {
      const response = weloveDevsResponseSchema.parse(payload);
      const currentPage = cursor ? Number.parseInt(cursor, 10) : 0;
      const nextPage = currentPage + 1;
      const hasNextPage = nextPage * PAGE_SIZE < response.totalCount;

      return {
        items: response.values.map((job) => {
          const id = job.id ?? job.objectID;
          if (!id) throw new Error("WeLoveDevs offer is missing an identifier");
          const title = stripHtml(job.title);
          const salary = job.details?.salary;
          const salaryMax = salary?.max ?? salary?.maxPerYear ?? null;
          const publishedAt =
            timestamp(job.publishDate) ?? timestamp(job.createdAt) ?? timestamp(job.lastUpdate) ?? new Date();
          const fallbackPath = `/app/job/${job.seoAlias ?? id}`;

          return {
            externalId: id,
            title,
            company: {
              name: stripHtml(job.smallCompany?.companyName ?? "Entreprise WeLoveDevs"),
              ...(job.smallCompany?.url
                ? { websiteUrl: safeUrl(job.smallCompany.url, "/") }
                : {}),
              ...(job.logoUrl ? { logoUrl: safeUrl(job.logoUrl, "/") } : {}),
            },
            location:
              stripHtml(job.formattedPlaces.find((place) => place.trim()) ?? "") ||
              stripHtml(job.details?.locale ?? "") ||
              "Localisation non précisée",
            contractType: mapContractType(job.contractTypes.join(" ")),
            salaryMin: salary?.min ?? null,
            salaryMax,
            salaryCurrency: salaryCurrency(salary?.currency),
            salaryPeriod: salaryPeriod(salary?.recurrence),
            remoteMode: remoteMode(job),
            description: safeDescription(
              job.rawDescription ?? job.description ?? job.descriptionPreview ?? "",
              title,
            ),
            originalUrl: safeUrl(job.url, fallbackPath),
            source: { name: "WeLoveDevs", baseUrl: API_BASE_URL },
            publishedAt: publishedAt.toISOString(),
            expiresAt: null,
            skills: job.skillsList.map(({ name, value }) => ({
              name: stripHtml(name),
              isRequired: (value ?? 0) >= 0.75,
            })),
          };
        }),
        nextCursor: hasNextPage ? String(nextPage) : null,
      };
    },
  };
}
