import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { testEnv } from "../helpers/test-env.js";

const frontendDir = mkdtempSync(path.join(tmpdir(), "jobaggregator-frontend-"));
writeFileSync(path.join(frontendDir, "index.html"), "<!doctype html><title>Job Aggregator</title>");
mkdirSync(path.join(frontendDir, "assets"));
writeFileSync(path.join(frontendDir, "assets", "app.js"), "console.log('ok');");

const app = createApp({ ...testEnv, FRONTEND_DIST_DIR: frontendDir }, createLogger(testEnv));

describe("frontend served by the API (single-server deployment)", () => {
  it("serves built assets", async () => {
    const response = await request(app).get("/assets/app.js").expect(200);
    expect(response.text).toContain("console.log");
  });

  it("serves index.html for client-side routes", async () => {
    const response = await request(app).get("/offres/123").expect(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.text).toContain("<title>Job Aggregator</title>");
  });

  it("keeps the JSON 404 for unknown API routes", async () => {
    const response = await request(app).get("/api/unknown").expect(404);
    expect(response.body).toMatchObject({ error: { code: "ROUTE_NOT_FOUND" } });
  });

  it("does not serve the frontend unless configured", async () => {
    const apiOnly = createApp(testEnv, createLogger(testEnv));
    await request(apiOnly).get("/offres/123").expect(404);
  });
});
