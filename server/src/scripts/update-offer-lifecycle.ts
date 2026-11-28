import "dotenv/config";

import { createPrismaClient } from "../lib/prisma.js";
import {
  DEFAULT_ARCHIVE_RETENTION_DAYS,
} from "../modules/offers/offer-lifecycle.js";
import { PrismaOfferLifecycleRepository } from "../modules/offers/offer-lifecycle.repository.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !URL.canParse(databaseUrl) || new URL(databaseUrl).protocol !== "mysql:") {
  throw new Error("DATABASE_URL must be a valid MySQL connection string");
}

const archiveAfterDays = Number(
  process.env.OFFER_ARCHIVE_AFTER_DAYS ?? DEFAULT_ARCHIVE_RETENTION_DAYS,
);
if (!Number.isInteger(archiveAfterDays) || archiveAfterDays < 1) {
  throw new Error("OFFER_ARCHIVE_AFTER_DAYS must be a positive integer");
}

const prisma = createPrismaClient(databaseUrl);

async function main() {
  await prisma.$connect();
  try {
    const report = await new PrismaOfferLifecycleRepository(prisma).maintain(
      new Date(),
      archiveAfterDays,
    );
    console.log(JSON.stringify({ report }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unexpected lifecycle update failure");
  await prisma.$disconnect();
  process.exitCode = 1;
});
