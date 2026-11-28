import { describe, expect, it, vi } from "vitest";

import { MultiSourcePipeline } from "../../src/modules/ingestion/multi-source-pipeline.js";
import type { SourceAdapter } from "../../src/modules/ingestion/source-collector.js";
import { MemoryIngestionRepository } from "../helpers/memory-ingestion-repository.js";

function offer(source: string, id: string) {
  return {
    externalId: id,
    title: `TypeScript Engineer ${id}`,
    company: { name: `${source} Company` },
    location: "Remote",
    contractType: "CDI",
    remoteMode: "REMOTE",
    description: "Build and maintain reliable TypeScript services for our customers.",
    originalUrl: `https://${source.toLowerCase()}.example.com/jobs/${id}`,
    source: { name: source, baseUrl: `https://${source.toLowerCase()}.example.com` },
    publishedAt: "2026-07-21T08:00:00.000Z",
    skills: [{ name: "TypeScript", isRequired: true }],
  };
}

function adapter(name: string, items: unknown[]): SourceAdapter<unknown> {
  return {
    name,
    buildUrl: () => new URL(`https://${name.toLowerCase()}.example.com/jobs`),
    parsePage: () => ({ items, nextCursor: null }),
  };
}

describe("multi-source ingestion pipeline", () => {
  it("collects and imports two sources while preserving provenance", async () => {
    const repository = new MemoryIngestionRepository();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 200 })));
    const report = await new MultiSourcePipeline(repository).run([
      { adapter: adapter("First", [offer("First", "1")]), collectorOptions: { fetcher } },
      { adapter: adapter("Second", [offer("Second", "2")]), collectorOptions: { fetcher } },
    ]);

    expect(report.totals).toMatchObject({
      sources: 2,
      succeeded: 2,
      failed: 0,
      collected: 2,
      created: 2,
      age: {
        measured: 2,
        missingPublishedAt: 0,
      },
    });
    expect(report.totals.age.averageAgeDays).not.toBeNull();
    expect(report.totals.age.averageAgeDays ?? 0).toBeGreaterThanOrEqual(0);
    expect(report.sources[0]).toMatchObject({
      status: "success",
      collection: { age: { measured: 1, missingPublishedAt: 0 } },
    });
    expect(repository.offers.map((item) => item.source.name).sort()).toEqual(["First", "Second"]);
  });

  it("isolates a failed source and imports the healthy source", async () => {
    const repository = new MemoryIngestionRepository();
    const healthyFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 200 }));
    const failedFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 503 }));
    const report = await new MultiSourcePipeline(repository).run([
      {
        adapter: adapter("Unavailable", []),
        collectorOptions: { fetcher: failedFetch, retries: 0 },
      },
      {
        adapter: adapter("Healthy", [offer("Healthy", "1")]),
        collectorOptions: { fetcher: healthyFetch },
      },
    ]);

    expect(report.totals).toMatchObject({ succeeded: 1, failed: 1, created: 1 });
    expect(report.sources).toContainEqual({
      source: "Unavailable",
      status: "failed",
      reason: "Source returned HTTP 503",
    });
    expect(repository.offers[0]?.source.name).toBe("Healthy");
  });

  it("isolates a source whose response format changed", async () => {
    const repository = new MemoryIngestionRepository();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 200 })));
    const malformed: SourceAdapter<unknown> = {
      name: "ChangedFormat",
      buildUrl: () => new URL("https://changed.example.com/jobs"),
      parsePage: () => {
        throw new Error("Invalid source response format");
      },
    };
    const report = await new MultiSourcePipeline(repository).run([
      { adapter: malformed, collectorOptions: { fetcher, retries: 0 } },
      {
        adapter: adapter("Healthy", [offer("Healthy", "2")]),
        collectorOptions: { fetcher },
      },
    ]);

    expect(report.totals).toMatchObject({ succeeded: 1, failed: 1, created: 1 });
    expect(report.sources).toContainEqual({
      source: "ChangedFormat",
      status: "failed",
      reason: "Invalid source response format",
    });
  });
});
