import { createServer } from "node:http";

import { createApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { createLogger } from "./lib/logger.js";
import { createPrismaClient } from "./lib/prisma.js";
import { PrismaAdminRepository } from "./modules/admin/admin.repository.js";
import { PrismaApplicationRepository } from "./modules/applications/application.repository.js";
import { PrismaAuthRepository } from "./modules/auth/auth.repository.js";
import { PrismaFavoriteRepository } from "./modules/favorites/favorite.repository.js";
import { PrismaOfferRepository } from "./modules/offers/offer.repository.js";
import { PrismaProfileRepository } from "./modules/profile/profile.repository.js";
import { PrismaRecommendationRepository } from "./modules/recommendations/recommendation.repository.js";

const env = parseEnv();
const logger = createLogger(env);
const prisma = createPrismaClient(env.DATABASE_URL);
const app = createApp(env, logger, {
  adminRepository: new PrismaAdminRepository(prisma),
  applicationRepository: new PrismaApplicationRepository(prisma),
  authRepository: new PrismaAuthRepository(prisma),
  favoriteRepository: new PrismaFavoriteRepository(prisma),
  offerRepository: new PrismaOfferRepository(prisma),
  profileRepository: new PrismaProfileRepository(prisma),
  recommendationRepository: new PrismaRecommendationRepository(prisma),
  checkDatabase: async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
});
const server = createServer(app);

async function start() {
  await prisma.$connect();
  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, "API server started");
  });
}

let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  logger.info({ signal }, "Shutdown signal received");

  server.close(async (error) => {
    await prisma.$disconnect();

    if (error) {
      logger.error({ err: error }, "Server shutdown failed");
      process.exitCode = 1;
    }

    logger.info("API server stopped");
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

process.on("unhandledRejection", (error) => {
  logger.fatal({ err: error }, "Unhandled promise rejection");
  process.exitCode = 1;
  shutdown("SIGTERM");
});

start().catch(async (error: unknown) => {
  logger.fatal({ err: error }, "API server failed to start");
  await prisma.$disconnect();
  process.exitCode = 1;
});
