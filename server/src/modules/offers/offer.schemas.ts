import { z } from "zod";

export const offerListQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(200).optional(),
  company: z.string().trim().min(1).max(191).optional(),
  location: z.string().trim().min(1).max(191).optional(),
  contractType: z
    .enum([
      "CDI",
      "CDD",
      "FREELANCE",
      "INTERNSHIP",
      "APPRENTICESHIP",
      "TEMPORARY",
      "OTHER",
    ])
    .optional(),
  remote: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  salaryMin: z.coerce.number().int().nonnegative().optional(),
  skills: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .transform((value) => [
      ...new Set(
        value
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
      ),
    ])
    .refine(
      (skills) => skills.length > 0 && skills.length <= 10,
      "skills must contain 1 to 10 values",
    )
    .optional(),
  source: z.string().trim().min(1).max(120).optional(),
  sort: z
    .enum([
      "date",
      "date_desc",
      "date_asc",
      "salary",
      "salary_desc",
      "salary_asc",
      "relevance",
    ])
    .default("date"),
});

export const offerIdSchema = z.uuid();
