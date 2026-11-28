import type { CorsOptions } from "cors";

import { AppError } from "../utils/app-error.js";

export function createCorsOptions(frontendOrigin: string): CorsOptions {
  return {
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    origin(origin, callback) {
      if (origin === undefined || origin === frontendOrigin) {
        callback(null, true);
        return;
      }

      callback(new AppError(403, "ORIGIN_NOT_ALLOWED", "Origin is not allowed"));
    },
  };
}
