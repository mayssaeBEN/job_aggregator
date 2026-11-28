import { z } from "zod";

export const adminListQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminOfferListQuerySchema = adminListQuerySchema.extend({
  status: z.enum(["ACTIVE", "ARCHIVED", "EXPIRED"]).optional(),
});

export const adminOfferParamsSchema = z.strictObject({
  id: z.uuid(),
});

export const updateAdminOfferStatusSchema = z.strictObject({
  status: z.enum(["ACTIVE", "ARCHIVED", "EXPIRED"]),
});
