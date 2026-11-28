import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { testEnv } from "../helpers/test-env.js";

const app = createApp(testEnv, createLogger(testEnv));

describe("API infrastructure", () => {
  it("reports its health", async () => {
    const response = await request(app).get("/api/health").expect(200);

    expect(response.body).toMatchObject({
      data: {
        status: "ok",
        database: "up",
      },
    });
    expect(
      z.object({ data: z.object({ timestamp: z.iso.datetime() }) }).safeParse(response.body)
        .success,
    ).toBe(true);
    expect(response.headers["x-request-id"]).toEqual(expect.any(String));
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });

  it("does not report healthy when the database check fails", async () => {
    const unavailableApp = createApp(testEnv, createLogger(testEnv), {
      checkDatabase: () => Promise.reject(new Error("database unavailable")),
    });
    const response = await request(unavailableApp).get("/api/health").expect(500);

    expect(response.body).toMatchObject({
      error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" },
    });
  });

  it("returns a structured 404 response", async () => {
    const response = await request(app).get("/api/unknown").expect(404);

    expect(response.body).toMatchObject({
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "Route GET /api/unknown was not found",
      },
    });
  });

  it("rejects malformed JSON", async () => {
    const response = await request(app)
      .post("/api/unknown")
      .set("Content-Type", "application/json")
      .send('{"invalid"')
      .expect(400);

    expect(response.body).toMatchObject({ error: { code: "INVALID_JSON" } });
  });

  it("rejects oversized request bodies", async () => {
    const response = await request(app)
      .post("/api/unknown")
      .send({ payload: "x".repeat(2_048) })
      .expect(413);

    expect(response.body).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });

  it("allows the configured frontend origin", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("Origin", testEnv.FRONTEND_ORIGIN)
      .expect(200);

    expect(response.headers["access-control-allow-origin"]).toBe(testEnv.FRONTEND_ORIGIN);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("rejects an unknown browser origin", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("Origin", "https://malicious.example")
      .expect(403);

    expect(response.body).toMatchObject({ error: { code: "ORIGIN_NOT_ALLOWED" } });
  });
});
