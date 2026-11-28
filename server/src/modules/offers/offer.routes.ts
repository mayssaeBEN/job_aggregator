import { Router } from "express";

import { offerIdSchema, offerListQuerySchema } from "./offer.schemas.js";
import { OfferService } from "./offer.service.js";
import type { OfferRepository } from "./offer.types.js";

export function createOfferRouter(repository: OfferRepository) {
  const router = Router();
  const service = new OfferService(repository);

  router.get("/", async (request, response) => {
    const query = offerListQuerySchema.parse(request.query);
    response.status(200).json(await service.list(query));
  });

  router.get("/:id", async (request, response) => {
    const id = offerIdSchema.parse(request.params.id);
    response.status(200).json(await service.getById(id));
  });

  return router;
}
