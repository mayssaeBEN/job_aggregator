import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";

import { createCorsOptions } from "./config/cors.js";
import type { AppEnv } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFoundHandler } from "./middlewares/not-found.js";
import { createAdminRouter } from "./modules/admin/admin.routes.js";
import type { AdminRepository } from "./modules/admin/admin.types.js";
import { createApplicationRouter } from "./modules/applications/application.routes.js";
import type { ApplicationRepository } from "./modules/applications/application.types.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { createAuthContext } from "./modules/auth/auth.context.js";
import type { AuthRepository } from "./modules/auth/auth.types.js";
import { createFavoriteRouter } from "./modules/favorites/favorite.routes.js";
import type { FavoriteRepository } from "./modules/favorites/favorite.types.js";
import { createOfferRouter } from "./modules/offers/offer.routes.js";
import type { OfferRepository } from "./modules/offers/offer.types.js";
import { createProfileRouter } from "./modules/profile/profile.routes.js";
import type { ProfileRepository } from "./modules/profile/profile.types.js";
import { LocalRecommendationEngine } from "./modules/recommendations/recommendation.engine.js";
import { createRecommendationRouter } from "./modules/recommendations/recommendation.routes.js";
import type {
  RecommendationEngine,
  RecommendationRepository,
} from "./modules/recommendations/recommendation.types.js";
import { createHealthRouter, type DatabaseHealthCheck } from "./routes/health.js";

type AppDependencies = {
  adminRepository?: AdminRepository;
  applicationRepository?: ApplicationRepository;
  checkDatabase?: DatabaseHealthCheck;
  authRepository?: AuthRepository;
  favoriteRepository?: FavoriteRepository;
  offerRepository?: OfferRepository;
  profileRepository?: ProfileRepository;
  recommendationEngine?: RecommendationEngine;
  recommendationRepository?: RecommendationRepository;
  recommendationTimeoutMs?: number;
};

export function createApp(env: AppEnv, logger: Logger, dependencies: AppDependencies = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId(request: IncomingMessage, response: ServerResponse) {
        const requestId = request.headers["x-request-id"]?.toString() ?? randomUUID();
        response.setHeader("X-Request-Id", requestId);
        return requestId;
      },
    }),
  );
  app.use(helmet());
  app.use(cors(createCorsOptions(env.FRONTEND_ORIGIN)));
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests, please try again later",
        },
      },
    }),
  );
  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(cookieParser());

  app.use("/api/health", createHealthRouter(dependencies.checkDatabase));
  const authContext = dependencies.authRepository
    ? createAuthContext(env, dependencies.authRepository)
    : undefined;
  if (authContext) {
    app.use("/api/auth", createAuthRouter(env, authContext));
  }
  if (authContext && dependencies.adminRepository) {
    app.use(
      "/api/admin",
      createAdminRouter(dependencies.adminRepository, authContext.requireAuth),
    );
  }
  if (authContext && dependencies.applicationRepository) {
    app.use(
      "/api/applications",
      createApplicationRouter(dependencies.applicationRepository, authContext.requireAuth),
    );
  }
  if (authContext && dependencies.favoriteRepository) {
    app.use(
      "/api/favorites",
      createFavoriteRouter(dependencies.favoriteRepository, authContext.requireAuth),
    );
  }
  if (dependencies.offerRepository) {
    app.use("/api/offers", createOfferRouter(dependencies.offerRepository));
  }
  if (authContext && dependencies.profileRepository) {
    app.use(
      "/api/profile",
      createProfileRouter(dependencies.profileRepository, authContext.requireAuth),
    );
  }
  if (authContext && dependencies.recommendationRepository) {
    app.use(
      "/api/recommendations",
      createRecommendationRouter(
        dependencies.recommendationRepository,
        dependencies.recommendationEngine ?? new LocalRecommendationEngine(),
        authContext.requireAuth,
        dependencies.recommendationTimeoutMs,
      ),
    );
  }

  if (env.FRONTEND_DIST_DIR) {
    // Single-server deployment: the API also serves the built React app, so the
    // session cookie stays on the same origin. Unknown non-API GET routes get
    // index.html for client-side routing.
    const frontendDir = path.resolve(env.FRONTEND_DIST_DIR);
    app.use(express.static(frontendDir, { index: false, maxAge: "1h" }));
    app.use((request, response, next) => {
      if (request.method !== "GET" || request.path.startsWith("/api/")) {
        next();
        return;
      }
      response.sendFile(path.join(frontendDir, "index.html"));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
