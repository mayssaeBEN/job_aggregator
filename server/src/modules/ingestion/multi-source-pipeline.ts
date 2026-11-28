import { IngestionService } from "./ingestion.service.js";
import type { IngestionReport, IngestionRepository } from "./ingestion.types.js";
import {
  collectSource,
  type CollectionReport,
  type CollectorOptions,
  type SourceAdapter,
} from "./source-collector.js";

export type PipelineSource = {
  adapter: SourceAdapter<unknown>;
  collectorOptions?: CollectorOptions;
};

export type SourcePipelineSuccess = {
  source: string;
  status: "success";
  collection: Omit<CollectionReport<unknown>, "items"> & {
    itemsCollected: number;
    age: OfferAgeMetrics;
  };
  ingestion: IngestionReport;
};

export type SourcePipelineFailure = {
  source: string;
  status: "failed";
  reason: string;
};

export type MultiSourcePipelineReport = {
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  sources: Array<SourcePipelineSuccess | SourcePipelineFailure>;
  totals: {
    sources: number;
    succeeded: number;
    failed: number;
    collected: number;
    created: number;
    updated: number;
    ignored: number;
    rejected: number;
    age: OfferAgeMetrics;
  };
};

export type OfferAgeMetrics = {
  measured: number;
  missingPublishedAt: number;
  stale: number;
  staleRate: number;
  averageAgeDays: number | null;
  oldestAgeDays: number | null;
  newestAgeDays: number | null;
};

const DAY_IN_MS = 86_400_000;

function failureReason(error: unknown) {
  return error instanceof Error ? error.message : "Source collection failed";
}

function percentage(value: number) {
  return Math.round(value * 10_000) / 100;
}

function roundedDays(value: number) {
  return Math.round(value * 10) / 10;
}

function publishedAtDate(item: unknown) {
  if (typeof item !== "object" || item === null || !("publishedAt" in item)) return null;
  const value = (item as { publishedAt?: unknown }).publishedAt;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== "string") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function summarizeOfferAge(
  items: unknown[],
  now = new Date(),
  staleAfterDays = 30,
): OfferAgeMetrics {
  let measured = 0;
  let missingPublishedAt = 0;
  let stale = 0;
  let totalAgeDays = 0;
  let oldestAgeDays: number | null = null;
  let newestAgeDays: number | null = null;

  for (const item of items) {
    const publishedAt = publishedAtDate(item);
    if (!publishedAt) {
      missingPublishedAt += 1;
      continue;
    }

    const ageDays = Math.max(0, (now.getTime() - publishedAt.getTime()) / DAY_IN_MS);
    measured += 1;
    totalAgeDays += ageDays;
    if (ageDays > staleAfterDays) stale += 1;
    oldestAgeDays = oldestAgeDays === null ? ageDays : Math.max(oldestAgeDays, ageDays);
    newestAgeDays = newestAgeDays === null ? ageDays : Math.min(newestAgeDays, ageDays);
  }

  return {
    measured,
    missingPublishedAt,
    stale,
    staleRate: measured === 0 ? 0 : percentage(stale / measured),
    averageAgeDays: measured === 0 ? null : roundedDays(totalAgeDays / measured),
    oldestAgeDays: oldestAgeDays === null ? null : roundedDays(oldestAgeDays),
    newestAgeDays: newestAgeDays === null ? null : roundedDays(newestAgeDays),
  };
}

function aggregateOfferAge(sources: SourcePipelineSuccess[]): OfferAgeMetrics {
  let measured = 0;
  let missingPublishedAt = 0;
  let stale = 0;
  let totalAgeDays = 0;
  let oldestAgeDays: number | null = null;
  let newestAgeDays: number | null = null;

  for (const source of sources) {
    const age = source.collection.age;
    measured += age.measured;
    missingPublishedAt += age.missingPublishedAt;
    stale += age.stale;
    totalAgeDays += (age.averageAgeDays ?? 0) * age.measured;
    if (age.oldestAgeDays !== null) {
      oldestAgeDays = oldestAgeDays === null ? age.oldestAgeDays : Math.max(oldestAgeDays, age.oldestAgeDays);
    }
    if (age.newestAgeDays !== null) {
      newestAgeDays = newestAgeDays === null ? age.newestAgeDays : Math.min(newestAgeDays, age.newestAgeDays);
    }
  }

  return {
    measured,
    missingPublishedAt,
    stale,
    staleRate: measured === 0 ? 0 : percentage(stale / measured),
    averageAgeDays: measured === 0 ? null : roundedDays(totalAgeDays / measured),
    oldestAgeDays,
    newestAgeDays,
  };
}

export class MultiSourcePipeline {
  private readonly ingestion: IngestionService;

  constructor(private readonly repository: IngestionRepository) {
    this.ingestion = new IngestionService(repository);
  }

  async run(sources: PipelineSource[]): Promise<MultiSourcePipelineReport> {
    const startedAt = new Date();
    const results = await Promise.all(
      sources.map(async ({ adapter, collectorOptions }) => {
        try {
          const collection = await collectSource(adapter, collectorOptions);
          const ingestion = await this.ingestion.import(collection.items);
          const age = summarizeOfferAge(collection.items, startedAt);
          return {
            source: adapter.name,
            status: "success" as const,
            collection: {
              source: collection.source,
              pagesFetched: collection.pagesFetched,
              retries: collection.retries,
              completed: collection.completed,
              nextCursor: collection.nextCursor,
              itemsCollected: collection.items.length,
              age,
            },
            ingestion,
          };
        } catch (error) {
          return {
            source: adapter.name,
            status: "failed" as const,
            reason: failureReason(error),
          };
        }
      }),
    );
    const finishedAt = new Date();
    const successes = results.filter(
      (result): result is SourcePipelineSuccess => result.status === "success",
    );
    const age = aggregateOfferAge(successes);

    return {
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      sources: results,
      totals: {
        sources: results.length,
        succeeded: successes.length,
        failed: results.length - successes.length,
        collected: successes.reduce((total, result) => total + result.collection.itemsCollected, 0),
        created: successes.reduce((total, result) => total + result.ingestion.created, 0),
        updated: successes.reduce((total, result) => total + result.ingestion.updated, 0),
        ignored: successes.reduce((total, result) => total + result.ingestion.ignored, 0),
        rejected: successes.reduce((total, result) => total + result.ingestion.rejected, 0),
        age,
      },
    };
  }
}
