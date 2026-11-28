import type { RequestHandler } from "express";
import { Router } from "express";

import { AppError } from "../../utils/app-error.js";
import { favoriteParamsSchema } from "./favorite.schemas.js";
import { FavoriteService } from "./favorite.service.js";
import type { FavoriteRepository } from "./favorite.types.js";

function authenticatedUserId(userId: string | undefined) {
  if (!userId) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

export function createFavoriteRouter(repository: FavoriteRepository, requireAuth: RequestHandler) {
  const router = Router();
  const service = new FavoriteService(repository);

  router.use(requireAuth);

  router.get("/", async (request, response) => {
    response.status(200).json(await service.list(authenticatedUserId(request.authenticatedUserId)));
  });

  router.post("/:offerId", async (request, response) => {
    const { offerId } = favoriteParamsSchema.parse(request.params);
    const result = await service.add(authenticatedUserId(request.authenticatedUserId), offerId);
    response.status(201).json(result);
  });

  router.delete("/:offerId", async (request, response) => {
    const { offerId } = favoriteParamsSchema.parse(request.params);
    await service.remove(authenticatedUserId(request.authenticatedUserId), offerId);
    response.status(204).send();
  });

  return router;
}
