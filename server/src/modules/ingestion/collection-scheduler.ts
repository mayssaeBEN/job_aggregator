export type ScheduledRun = {
  status: "success" | "failed" | "skipped";
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  reason?: string;
};

export type CollectionSchedulerOptions = {
  onRun?: (run: ScheduledRun) => void;
};

export class CollectionScheduler {
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly task: () => Promise<unknown>,
    private readonly options: CollectionSchedulerOptions = {},
  ) {}

  async run(): Promise<ScheduledRun> {
    const startedAt = new Date();
    if (this.running) {
      const skipped = {
        status: "skipped" as const,
        startedAt: startedAt.toISOString(),
        finishedAt: startedAt.toISOString(),
        durationMs: 0,
        reason: "Previous collection is still running",
      };
      this.options.onRun?.(skipped);
      return skipped;
    }

    this.running = true;
    let status: ScheduledRun["status"] = "success";
    let reason: string | undefined;
    try {
      await this.task();
    } catch (error) {
      status = "failed";
      reason = error instanceof Error ? error.message : "Collection job failed";
    } finally {
      this.running = false;
    }
    const finishedAt = new Date();
    const result: ScheduledRun = {
      status,
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      ...(reason ? { reason } : {}),
    };
    this.options.onRun?.(result);
    return result;
  }

  start(intervalMs: number, runImmediately = true) {
    if (!Number.isInteger(intervalMs) || intervalMs < 1_000) {
      throw new Error("Collection interval must be an integer of at least 1000 ms");
    }
    if (this.timer) return;
    if (runImmediately) void this.run();
    this.timer = setInterval(() => void this.run(), intervalMs);
  }

  stop() {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
