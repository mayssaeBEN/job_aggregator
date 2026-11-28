export type SourcePage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type SourceAdapter<T> = {
  name: string;
  buildUrl(cursor: string | null): URL;
  buildRequestInit?(): RequestInit;
  parsePage(payload: unknown, cursor?: string | null): SourcePage<T>;
};

export type CollectorOptions = {
  maxPages?: number;
  retries?: number;
  timeoutMs?: number;
  rateLimitMs?: number;
  fetcher?: typeof fetch;
  wait?: (durationMs: number) => Promise<void>;
};

export type CollectionReport<T> = {
  source: string;
  items: T[];
  pagesFetched: number;
  retries: number;
  completed: boolean;
  nextCursor: string | null;
};

const defaultWait = (durationMs: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, durationMs);
  });

async function fetchPage<T>(
  adapter: SourceAdapter<T>,
  cursor: string | null,
  options: Required<Pick<CollectorOptions, "retries" | "timeoutMs" | "fetcher" | "wait">>,
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    try {
      const requestInit = adapter.buildRequestInit?.();
      const response = await options.fetcher(adapter.buildUrl(cursor), {
        ...requestInit,
        headers: { accept: "application/json" },
        ...(requestInit?.headers
          ? {
              headers: {
                accept: "application/json",
                ...Object.fromEntries(new Headers(requestInit.headers)),
              },
            }
          : {}),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!response.ok) throw new Error(`Source returned HTTP ${response.status}`);
      return {
        page: adapter.parsePage(await response.json(), cursor),
        retries: attempt,
      };
    } catch (error) {
      lastError = error;
      if (attempt < options.retries) await options.wait(2 ** attempt * 250);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Source collection failed");
}

export async function collectSource<T>(
  adapter: SourceAdapter<T>,
  options: CollectorOptions = {},
): Promise<CollectionReport<T>> {
  const maxPages = options.maxPages ?? 20;
  const rateLimitMs = options.rateLimitMs ?? 250;
  const wait = options.wait ?? defaultWait;
  const sharedOptions = {
    retries: options.retries ?? 2,
    timeoutMs: options.timeoutMs ?? 10_000,
    fetcher: options.fetcher ?? fetch,
    wait,
  };
  const report: CollectionReport<T> = {
    source: adapter.name,
    items: [],
    pagesFetched: 0,
    retries: 0,
    completed: false,
    nextCursor: null,
  };
  let cursor: string | null = null;

  do {
    const result: { page: SourcePage<T>; retries: number } = await fetchPage(
      adapter,
      cursor,
      sharedOptions,
    );
    report.items.push(...result.page.items);
    report.pagesFetched += 1;
    report.retries += result.retries;
    cursor = result.page.nextCursor;
    report.nextCursor = cursor;
    if (cursor && report.pagesFetched < maxPages && rateLimitMs > 0) {
      await wait(rateLimitMs);
    }
  } while (cursor && report.pagesFetched < maxPages);

  report.completed = cursor === null;
  return report;
}
