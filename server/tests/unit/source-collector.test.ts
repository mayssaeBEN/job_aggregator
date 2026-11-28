import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import {
  collectSource,
  type SourceAdapter,
} from "../../src/modules/ingestion/source-collector.js";

const pageSchema = z.object({
  items: z.array(z.string()),
  nextCursor: z.string().nullable(),
});

const adapter: SourceAdapter<string> = {
  name: "Test Jobs",
  buildUrl(cursor) {
    const url = new URL("https://jobs.example.com/offers");
    if (cursor) url.searchParams.set("cursor", cursor);
    return url;
  },
  parsePage(payload) {
    return pageSchema.parse(payload);
  },
};

function response(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("source collector", () => {
  it("collects paginated results and applies rate limiting", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ items: ["one"], nextCursor: "page-2" }))
      .mockResolvedValueOnce(response({ items: ["two"], nextCursor: null }));
    const wait = vi.fn(() => Promise.resolve());

    await expect(
      collectSource(adapter, { fetcher, wait, rateLimitMs: 100 }),
    ).resolves.toEqual({
      source: "Test Jobs",
      items: ["one", "two"],
      pagesFetched: 2,
      retries: 0,
      completed: true,
      nextCursor: null,
    });
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      new URL("https://jobs.example.com/offers?cursor=page-2"),
      expect.any(Object),
    );
    expect(wait).toHaveBeenCalledWith(100);
  });

  it("merges source authentication headers with the JSON accept header", async () => {
    const authenticatedAdapter: SourceAdapter<string> = {
      ...adapter,
      buildRequestInit: () => ({ headers: { "X-API-Key": "private-test-key" } }),
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(response({ items: ["secured"], nextCursor: null }));

    await collectSource(authenticatedAdapter, { fetcher });

    const request = fetcher.mock.calls[0]?.[1];
    const headers = new Headers(request?.headers);
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("X-API-Key")).toBe("private-test-key");
  });

  it("retries a temporary source failure with exponential backoff", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ error: "temporary" }, 503))
      .mockResolvedValueOnce(response({ items: ["recovered"], nextCursor: null }));
    const wait = vi.fn(() => Promise.resolve());

    const report = await collectSource(adapter, { fetcher, wait, retries: 2 });

    expect(report).toMatchObject({ items: ["recovered"], retries: 1, completed: true });
    expect(wait).toHaveBeenCalledWith(250);
  });

  it("returns a resumable cursor when the page limit is reached", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      response({ items: ["partial"], nextCursor: "resume-here" }),
    );

    await expect(
      collectSource(adapter, { fetcher, maxPages: 1, rateLimitMs: 0 }),
    ).resolves.toMatchObject({
      pagesFetched: 1,
      completed: false,
      nextCursor: "resume-here",
    });
  });

  it("fails after exhausting retries", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response({}, 500));
    const wait = vi.fn(() => Promise.resolve());

    await expect(collectSource(adapter, { fetcher, wait, retries: 1 })).rejects.toThrow(
      "Source returned HTTP 500",
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
