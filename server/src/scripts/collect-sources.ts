import "dotenv/config";

import { createPrismaClient } from "../lib/prisma.js";
import { arbeitnowAdapter } from "../modules/ingestion/adapters/arbeitnow.adapter.js";
import { remotiveAdapter } from "../modules/ingestion/adapters/remotive.adapter.js";
import { createWeloveDevsAdapter } from "../modules/ingestion/adapters/welovedevs.adapter.js";
import { CollectionScheduler } from "../modules/ingestion/collection-scheduler.js";
import { PrismaIngestionRepository } from "../modules/ingestion/ingestion.repository.js";
import { MultiSourcePipeline } from "../modules/ingestion/multi-source-pipeline.js";
import { evaluatePipelineReport } from "../modules/ingestion/pipeline-evaluation.js";
import { buildPipelineMetrics } from "../modules/ingestion/run-metrics.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !URL.canParse(databaseUrl) || new URL(databaseUrl).protocol !== "mysql:") {
  throw new Error("DATABASE_URL must be a valid MySQL connection string");
}

const intervalMs = Number(process.env.COLLECTION_INTERVAL_MS ?? 21_600_000);
if (!Number.isInteger(intervalMs) || intervalMs < 1_000) {
  throw new Error("COLLECTION_INTERVAL_MS must be an integer of at least 1000");
}

const prisma = createPrismaClient(databaseUrl);
const pipeline = new MultiSourcePipeline(new PrismaIngestionRepository(prisma));
const sourceName = process.argv
  .find((argument) => argument.startsWith("--source="))
  ?.slice("--source=".length)
  .trim()
  .toLowerCase();
const maxPagesArgument = process.argv
  .find((argument) => argument.startsWith("--max-pages="))
  ?.slice("--max-pages=".length);
const maxPages = maxPagesArgument ? Number.parseInt(maxPagesArgument, 10) : undefined;
if (maxPages !== undefined && (!Number.isInteger(maxPages) || maxPages < 1)) {
  throw new Error("--max-pages must be a positive integer");
}
const pageLimit = maxPages === undefined ? {} : { maxPages };

// The WeLoveDevs key is only required when WeLoveDevs is part of the run
// (e.g. `--source=arbeitnow` works without it).
const includesWeloveDevs = !sourceName || sourceName === "welovedevs";
const weloveDevsApiKey = process.env.WELOVEDEVS_API_KEY;
if (includesWeloveDevs && !weloveDevsApiKey?.trim()) {
  throw new Error("WELOVEDEVS_API_KEY is required");
}

const sources = [
  ...(includesWeloveDevs
    ? [
        {
          adapter: createWeloveDevsAdapter(weloveDevsApiKey ?? ""),
          collectorOptions: { rateLimitMs: 1_000, retries: 0, ...pageLimit },
        },
      ]
    : []),
  { adapter: remotiveAdapter, collectorOptions: pageLimit },
  { adapter: arbeitnowAdapter, collectorOptions: pageLimit },
].filter(({ adapter }) => !sourceName || adapter.name.toLowerCase() === sourceName);

if (sources.length === 0) {
  throw new Error(`Unknown source: ${sourceName}`);
}

async function collect() {
  const report = await pipeline.run(sources);
  console.log(
    JSON.stringify(
      { report, evaluation: evaluatePipelineReport(report), metrics: buildPipelineMetrics(report) },
      null,
      2,
    ),
  );
}

async function main() {
  await prisma.$connect();
  if (process.argv.includes("--once")) {
    await collect();
    await prisma.$disconnect();
    return;
  }

  const scheduler = new CollectionScheduler(collect, {
    onRun: (run) => console.log(JSON.stringify({ scheduledRun: run })),
  });
  scheduler.start(intervalMs);

  const shutdown = async () => {
    scheduler.stop();
    await prisma.$disconnect();
  };
  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

main().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unexpected collection failure");
  await prisma.$disconnect();
  process.exitCode = 1;
});
