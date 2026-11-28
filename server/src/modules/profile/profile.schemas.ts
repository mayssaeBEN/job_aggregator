import { z } from "zod";

const uniqueTrimmedStrings = (maxItems: number, maxLength: number) =>
  z
    .array(z.string().trim().min(1).max(maxLength))
    .max(maxItems)
    .transform((values) => [...new Set(values)]);

const preferencesSchema = z
  .strictObject({
    preferredLocations: uniqueTrimmedStrings(20, 191).optional(),
    contractTypes: z
      .array(
        z.enum(["CDI", "CDD", "FREELANCE", "INTERNSHIP", "APPRENTICESHIP", "TEMPORARY", "OTHER"]),
      )
      .max(7)
      .transform((values) => [...new Set(values)])
      .optional(),
    salaryMin: z.number().int().min(0).max(1_000_000).nullable().optional(),
    remotePreference: z.enum(["ONSITE", "HYBRID", "REMOTE", "UNSPECIFIED"]).nullable().optional(),
    keywords: uniqueTrimmedStrings(30, 100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one preference must be provided",
  });

export const updateProfileSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(120).optional(),
    location: z.string().trim().min(1).max(191).nullable().optional(),
    skills: uniqueTrimmedStrings(50, 120).optional(),
    preferences: preferencesSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
