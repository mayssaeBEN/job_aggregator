import { z } from "zod";

export const recommendationQuerySchema = z.strictObject({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const recommendationProfileCompletenessSchema = z.enum(["empty", "partial", "ready"]);
export const recommendationProfileFieldSchema = z.enum([
  "skills",
  "preferredLocations",
  "contractTypes",
  "salaryMin",
  "remotePreference",
  "keywords",
]);
export const recommendationProfileSignalSourceSchema = z.enum([
  "explicit",
  "user_location",
  "favorite",
  "application",
]);

export const recommendationProfileSignalSchema = z.strictObject({
  value: z.string(),
  normalizedValue: z.string(),
  weight: z.number().positive(),
  sources: z.array(recommendationProfileSignalSourceSchema).min(1),
});

export const calculableRecommendationProfileSchema = z.strictObject({
  skills: z.array(z.string()),
  preferredLocations: z.array(z.string()),
  contractTypes: z.array(z.string()),
  salaryMin: z.number().int().positive().nullable(),
  remotePreference: z.string().nullable(),
  keywords: z.array(z.string()),
  computed: z.strictObject({
    completeness: recommendationProfileCompletenessSchema,
    score: z.number().int().min(0).max(100),
    missingFields: z.array(recommendationProfileFieldSchema),
    signals: z.strictObject({
      skills: z.array(recommendationProfileSignalSchema),
      locations: z.array(recommendationProfileSignalSchema),
      contractTypes: z.array(recommendationProfileSignalSchema),
      remoteModes: z.array(recommendationProfileSignalSchema),
      keywords: z.array(recommendationProfileSignalSchema),
      salaryMin: z.strictObject({
        value: z.number().int().positive().nullable(),
        sources: z.array(recommendationProfileSignalSourceSchema),
      }),
    }),
  }),
});
