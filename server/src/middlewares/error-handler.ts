import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { AppError } from "../utils/app-error.js";

type ErrorPayload = {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
};

export const errorHandler: ErrorRequestHandler = (error, request, response, _next) => {
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof ZodError) {
    appError = new AppError(400, "VALIDATION_ERROR", "Request validation failed", error.issues);
  } else if (error instanceof SyntaxError && "body" in error) {
    appError = new AppError(400, "INVALID_JSON", "Request body contains invalid JSON");
  } else if (error instanceof Error && error.message === "request entity too large") {
    appError = new AppError(413, "PAYLOAD_TOO_LARGE", "Request body is too large");
  } else {
    appError = new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred");
  }

  if (appError.statusCode >= 500) {
    request.log.error({ err: error }, "Unhandled request error");
  } else {
    request.log.warn({ err: error }, "Request rejected");
  }

  const requestId = response.getHeader("X-Request-Id")?.toString();
  const payload: ErrorPayload = {
    error: {
      code: appError.code,
      message: appError.message,
      ...(requestId === undefined ? {} : { requestId }),
      ...(appError.details === undefined ? {} : { details: appError.details }),
    },
  };

  response.status(appError.statusCode).json(payload);
};
