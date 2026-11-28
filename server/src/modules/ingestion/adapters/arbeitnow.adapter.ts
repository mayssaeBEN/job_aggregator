import { z } from "zod";

import type { CollectedOfferInput } from "../ingestion.schemas.js";
import type { SourceAdapter } from "../source-collector.js";
import { mapContractType, safeDescription } from "./adapter-utils.js";

const arbeitnowJobSchema = z.object({
  slug: z.string().min(1),
  company_name: z.string().min(1),
  title: z.string().min(1),
  description: z.string().default(""),
  remote: z.boolean().default(false),
  url: z.url(),
  tags: z.array(z.string()).default([]),
  job_types: z.array(z.string()).default([]),
  location: z.string().default("Unknown"),
  created_at: z.number().int().positive(),
});

const arbeitnowResponseSchema = z.object({
  data: z.array(arbeitnowJobSchema),
  links: z.object({ next: z.url().nullable() }),
});

export const arbeitnowAdapter: SourceAdapter<CollectedOfferInput> = {
  name: "Arbeitnow",
  buildUrl(cursor) {
    return cursor ? new URL(cursor) : new URL("https://www.arbeitnow.com/api/job-board-api");
  },
  parsePage(payload) {
    const response = arbeitnowResponseSchema.parse(payload);
    return {
      items: response.data.map((job) => ({
        externalId: job.slug,
        title: job.title,
        company: { name: job.company_name },
        location: job.location || "Unknown",
        contractType: mapContractType(job.job_types.join(" ")),
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: "EUR",
        salaryPeriod: "YEAR",
        remoteMode: job.remote ? "REMOTE" : "ONSITE",
        description: safeDescription(job.description, job.title),
        originalUrl: job.url,
        source: { name: "Arbeitnow", baseUrl: "https://www.arbeitnow.com" },
        publishedAt: new Date(job.created_at * 1_000).toISOString(),
        expiresAt: null,
        skills: job.tags.map((name) => ({ name, isRequired: false })),
      })),
      nextCursor: response.links.next,
    };
  },
};
