import type { RequestHandler } from "express";

import { AppError } from "../../utils/app-error.js";

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (request.authenticatedUser?.role !== "ADMIN") {
    next(new AppError(403, "ADMIN_REQUIRED", "Administrator access is required"));
    return;
  }

  next();
};
