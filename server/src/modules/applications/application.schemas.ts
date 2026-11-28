import { z } from "zod";

export const applicationStatusSchema = z.enum([
  "TO_APPLY",
  "APPLIED",
  "INTERVIEW",
  "ACCEPTED",
  "REJECTED",
]);

const notesSchema = z.string().trim().max(5_000).nullable();

export const createApplicationSchema = z.strictObject({
  offerId: z.uuid(),
  status: applicationStatusSchema.default("TO_APPLY"),
  notes: notesSchema.optional().default(null),
});

export const updateApplicationSchema = z
  .strictObject({
    status: applicationStatusSchema.optional(),
    notes: notesSchema.optional(),
  })
  .refine((input) => input.status !== undefined || input.notes !== undefined, {
    message: "At least one field must be provided",
  });

export const applicationParamsSchema = z.strictObject({ id: z.uuid() });
