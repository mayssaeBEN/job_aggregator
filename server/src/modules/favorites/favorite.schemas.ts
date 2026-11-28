import { z } from "zod";

export const favoriteParamsSchema = z.strictObject({ offerId: z.uuid() });
