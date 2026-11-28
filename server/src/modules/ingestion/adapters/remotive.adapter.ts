import { z } from "zod";

import type { CollectedOfferInput } from "../ingestion.schemas.js";
import type { SourceAdapter } from "../source-collector.js";
import { mapContractType, safeDescription } from "./adapter-utils.js";

const remotiveJobSchema = z.object({
  id: z.union([z.string(), z.number()]),
  url: z.url(),
  title: z.string().min(1),
  company_name: z.string().min(1),
  candidate_required_location: z.string().default("Worldwide"),
  job_type: z.string().default("unknown"),
  publication_date: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date"),
  description: z.string().default(""),
  tags: z.array(z.string()).default([]),
});

const remotiveResponseSchema = z.object({ jobs: z.array(remotiveJobSchema) });

export const remotiveAdapter: SourceAdapter<CollectedOfferInput> = {
  name: "Remotive",
  buildUrl() {
    return new URL("https://remotive.com/api/remote-jobs");
  },
  parsePage(payload) {
    const response = remotiveResponseSchema.parse(payload);
    return {
      items: response.jobs.map((job) => ({
        externalId: String(job.id),
        title: job.title,
        company: { name: job.company_name },
        location: job.candidate_required_location || "Worldwide",
        contractType: mapContractType(job.job_type),
        salaryMin: null,
        salaryMax: null,
        salaryCurrency: "USD",
        salaryPeriod: "YEAR",
        remoteMode: "REMOTE",
        description: safeDescription(job.description, job.title),
        originalUrl: job.url,
        source: { name: "Remotive", baseUrl: "https://remotive.com" },
        publishedAt: new Date(
          /(?:Z|[+-]\d{2}:\d{2})$/.test(job.publication_date)
            ? job.publication_date
            : `${job.publication_date}Z`,
        ).toISOString(),
        expiresAt: null,
        skills: job.tags.map((name) => ({ name, isRequired: false })),
      })),
      nextCursor: null,
    };
  },
};
