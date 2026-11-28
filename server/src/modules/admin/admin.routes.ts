import type { RequestHandler } from "express";
import { Router } from "express";

import { requireAdmin } from "./admin.middleware.js";
import {
  adminListQuerySchema,
  adminOfferListQuerySchema,
  adminOfferParamsSchema,
  updateAdminOfferStatusSchema,
} from "./admin.schemas.js";
import { AdminService } from "./admin.service.js";
import type { AdminRepository } from "./admin.types.js";

export function createAdminRouter(repository: AdminRepository, requireAuth: RequestHandler) {
  const router = Router();
  const service = new AdminService(repository);

  router.use(requireAuth, requireAdmin);

  router.get("/users", async (request, response) => {
    const query = adminListQuerySchema.parse(request.query);
    response.status(200).json(await service.listUsers(query));
  });

  router.get("/offers", async (request, response) => {
    const query = adminOfferListQuerySchema.parse(request.query);
    response.status(200).json(await service.listOffers(query));
  });

  router.patch("/offers/:id/status", async (request, response) => {
    const { id } = adminOfferParamsSchema.parse(request.params);
    const { status } = updateAdminOfferStatusSchema.parse(request.body);
    response.status(200).json(await service.updateOfferStatus(id, status));
  });

  return router;
}
