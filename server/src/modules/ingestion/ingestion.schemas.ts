import { z } from "zod";

const httpUrlSchema = z
  .url()
  .max(2048)
  .refine((value) => ["http:", "https:"].includes(new URL(value).protocol), "URL must use HTTP or HTTPS");

const contractTypeSchema = z.enum([
  "CDI",
  "CDD",
  "FREELANCE",
  "INTERNSHIP",
  "APPRENTICESHIP",
  "TEMPORARY",
  "OTHER",
]);

const remoteModeSchema = z.enum(["ONSITE", "HYBRID", "REMOTE", "UNSPECIFIED"]);
const salaryPeriodSchema = z.enum(["YEAR", "MONTH", "DAY", "HOUR"]);

export const collectedOfferSchema = z
  .strictObject({
    externalId: z.string().trim().min(1).max(191).optional(),
    title: z.string().trim().min(2).max(255),
    company: z.strictObject({
      name: z.string().trim().min(1).max(191),
      websiteUrl: httpUrlSchema.optional(),
      logoUrl: httpUrlSchema.optional(),
    }),
    location: z.string().trim().min(1).max(191),
    contractType: contractTypeSchema,
    salaryMin: z.number().int().nonnegative().nullable().default(null),
    salaryMax: z.number().int().nonnegative().nullable().default(null),
    salaryCurrency: z
      .string()
      .trim()
      .length(3)
      .regex(/^[a-z]{3}$/i, "salaryCurrency must be an ISO 4217 code")
      .transform((value) => value.toUpperCase())
      .default("EUR"),
    salaryPeriod: salaryPeriodSchema.default("YEAR"),
    remoteMode: remoteModeSchema.default("UNSPECIFIED"),
    description: z.string().trim().min(20).max(100_000),
    originalUrl: httpUrlSchema,
    source: z.strictObject({
      name: z.string().trim().min(1).max(120),
      baseUrl: httpUrlSchema,
    }),
    publishedAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    expiresAt: z
      .iso.datetime({ offset: true })
      .transform((value) => new Date(value))
      .nullable()
      .default(null),
    skills: z
      .array(
        z.strictObject({
          name: z.string().trim().min(1).max(120),
          isRequired: z.boolean().default(false),
        }),
      )
      .max(100)
      .default([]),
  })
  .superRefine((offer, context) => {
    if (
      offer.salaryMin !== null &&
      offer.salaryMax !== null &&
      offer.salaryMax < offer.salaryMin
    ) {
      context.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "salaryMax must be greater than salaryMin",
      });
    }
    if (offer.expiresAt && offer.expiresAt < offer.publishedAt) {
      context.addIssue({
        code: "custom",
        path: ["expiresAt"],
        message: "expiresAt must be after publishedAt",
      });
    }
  });

export type CollectedOffer = z.infer<typeof collectedOfferSchema>;
export type CollectedOfferInput = z.input<typeof collectedOfferSchema>;
