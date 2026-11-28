import { describe, expect, it, vi } from "vitest";

import { CollectionScheduler } from "../../src/modules/ingestion/collection-scheduler.js";

describe("collection scheduler", () => {
  it("reports successful and failed runs without crashing the scheduler", async () => {
    const successful = new CollectionScheduler(() => Promise.resolve());
    const failed = new CollectionScheduler(() => Promise.reject(new Error("source unavailable")));

    await expect(successful.run()).resolves.toMatchObject({ status: "success" });
    await expect(failed.run()).resolves.toMatchObject({
      status: "failed",
      reason: "source unavailable",
    });
  });

  it("skips overlapping runs", async () => {
    let release: (() => void) | undefined;
    const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const scheduler = new CollectionScheduler(task);
    const first = scheduler.run();

    await expect(scheduler.run()).resolves.toMatchObject({
      status: "skipped",
      reason: "Previous collection is still running",
    });
    release?.();
    await expect(first).resolves.toMatchObject({ status: "success" });
    expect(task).toHaveBeenCalledTimes(1);
  });
});
