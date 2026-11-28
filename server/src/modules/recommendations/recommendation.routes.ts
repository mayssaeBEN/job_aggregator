import type { RequestHandler } from "express";
import { Router } from "express";

import { AppError } from "../../utils/app-error.js";
import { recommendationQuerySchema } from "./recommendation.schemas.js";
import { RecommendationService } from "./recommendation.service.js";
import type { RecommendationEngine, RecommendationRepository } from "./recommendation.types.js";

function authenticatedUserId(userId: string | undefined) {
  if (!userId) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

export function createRecommendationRouter(
  repository: RecommendationRepository,
  engine: RecommendationEngine,
  requireAuth: RequestHandler,
  timeoutMs?: number,
) {
  const router = Router();
  const service = new RecommendationService(repository, engine, timeoutMs);
  router.use(requireAuth);

  router.get("/", async (request, response) => {
    const { limit } = recommendationQuerySchema.parse(request.query);
    response
      .status(200)
      .json(await service.list(authenticatedUserId(request.authenticatedUserId), limit));
  });
  return router;
}
