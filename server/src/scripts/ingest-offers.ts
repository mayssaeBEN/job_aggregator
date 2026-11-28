import "dotenv/config";

import { readFile } from "node:fs/promises";

import { createPrismaClient } from "../lib/prisma.js";
import { PrismaIngestionRepository } from "../modules/ingestion/ingestion.repository.js";
import { IngestionService } from "../modules/ingestion/ingestion.service.js";

async function main() {
  const filePath = process.argv[2];
  const databaseUrl = process.env.DATABASE_URL;
  if (!filePath) throw new Error("Usage: npm run ingest:offers -- <offers.json>");
  if (!databaseUrl || !URL.canParse(databaseUrl) || new URL(databaseUrl).protocol !== "mysql:") {
    throw new Error("DATABASE_URL must be a valid MySQL connection string");
  }

  const content: unknown = JSON.parse(await readFile(filePath, "utf8"));
  if (!Array.isArray(content)) throw new Error("The import file must contain a JSON array");

  const prisma = createPrismaClient(databaseUrl);
  try {
    await prisma.$connect();
    const report = await new IngestionService(new PrismaIngestionRepository(prisma)).import(content);
    console.log(JSON.stringify(report, null, 2));
    if (report.rejected > 0) process.exitCode = 2;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unexpected ingestion failure");
  process.exitCode = 1;
});
