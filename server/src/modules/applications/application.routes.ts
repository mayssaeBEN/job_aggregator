import type { RequestHandler } from "express";
import { Router } from "express";

import { AppError } from "../../utils/app-error.js";
import {
  applicationParamsSchema,
  createApplicationSchema,
  updateApplicationSchema,
} from "./application.schemas.js";
import { ApplicationService } from "./application.service.js";
import type { ApplicationRepository } from "./application.types.js";

function authenticatedUserId(userId: string | undefined) {
  if (!userId) throw new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required");
  return userId;
}

export function createApplicationRouter(
  repository: ApplicationRepository,
  requireAuth: RequestHandler,
) {
  const router = Router();
  const service = new ApplicationService(repository);
  router.use(requireAuth);

  router.get("/", async (request, response) => {
    response.status(200).json(await service.list(authenticatedUserId(request.authenticatedUserId)));
  });

  router.post("/", async (request, response) => {
    const input = createApplicationSchema.parse(request.body);
    response
      .status(201)
      .json(await service.add(authenticatedUserId(request.authenticatedUserId), input));
  });

  router.patch("/:id", async (request, response) => {
    const { id } = applicationParamsSchema.parse(request.params);
    const input = updateApplicationSchema.parse(request.body);
    response
      .status(200)
      .json(await service.update(authenticatedUserId(request.authenticatedUserId), id, input));
  });

  router.delete("/:id", async (request, response) => {
    const { id } = applicationParamsSchema.parse(request.params);
    await service.remove(authenticatedUserId(request.authenticatedUserId), id);
    response.status(204).send();
  });

  return router;
}
