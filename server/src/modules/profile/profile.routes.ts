import type { RequestHandler } from "express";
import { Router } from "express";

import { AppError } from "../../utils/app-error.js";
import { updateProfileSchema } from "./profile.schemas.js";
import { ProfileService } from "./profile.service.js";
import type { ProfileRepository } from "./profile.types.js";

function authenticatedUserId(userId: string | undefined) {
  if (!userId) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

export function createProfileRouter(repository: ProfileRepository, requireAuth: RequestHandler) {
  const router = Router();
  const service = new ProfileService(repository);
  router.use(requireAuth);

  router.get("/", async (request, response) => {
    response.status(200).json(await service.get(authenticatedUserId(request.authenticatedUserId)));
  });

  router.patch("/", async (request, response) => {
    const input = updateProfileSchema.parse(request.body);
    response
      .status(200)
      .json(await service.update(authenticatedUserId(request.authenticatedUserId), input));
  });

  return router;
}
