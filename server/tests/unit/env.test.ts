import { describe, expect, it } from "vitest";

import { parseEnv } from "../../src/config/env.js";

const requiredEnv = {
  DATABASE_URL: "mysql://test:test@localhost:3306/test",
  JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
};

describe("environment configuration", () => {
  it("applies safe development defaults", () => {
    expect(parseEnv(requiredEnv)).toMatchObject({
      NODE_ENV: "development",
      PORT: 3000,
      FRONTEND_ORIGIN: "http://localhost:5173",
      TRUST_PROXY: false,
    });
  });

  it("accepts a boolean or a hop count for TRUST_PROXY", () => {
    expect(parseEnv({ ...requiredEnv, TRUST_PROXY: "true" }).TRUST_PROXY).toBe(true);
    expect(parseEnv({ ...requiredEnv, TRUST_PROXY: "1" }).TRUST_PROXY).toBe(1);
    expect(() => parseEnv({ ...requiredEnv, TRUST_PROXY: "yes" })).toThrow(
      "Invalid environment configuration",
    );
  });

  it("rejects invalid configuration", () => {
    expect(() =>
      parseEnv({ ...requiredEnv, PORT: "70000" }),
    ).toThrow("Invalid environment configuration");
  });

  it("requires an explicit frontend origin in production", () => {
    expect(() =>
      parseEnv({
        NODE_ENV: "production",
        ...requiredEnv,
      }),
    ).toThrow(
      "FRONTEND_ORIGIN must be explicitly set in production",
    );
  });

  it("requires a database connection string", () => {
    expect(() => parseEnv({ JWT_SECRET: requiredEnv.JWT_SECRET })).toThrow("DATABASE_URL");
  });

  it("requires secure cookies in production", () => {
    expect(() =>
      parseEnv({
        ...requiredEnv,
        NODE_ENV: "production",
        FRONTEND_ORIGIN: "https://jobs.example.com",
      }),
    ).toThrow("COOKIE_SECURE must be true in production");
  });

  it("requires HTTPS for the production frontend origin", () => {
    expect(() =>
      parseEnv({
        ...requiredEnv,
        NODE_ENV: "production",
        FRONTEND_ORIGIN: "http://jobs.example.com",
        COOKIE_SECURE: "true",
      }),
    ).toThrow("FRONTEND_ORIGIN must use HTTPS in production");
  });

  it("rejects example JWT secrets in production", () => {
    expect(() =>
      parseEnv({
        ...requiredEnv,
        NODE_ENV: "production",
        FRONTEND_ORIGIN: "https://jobs.example.com",
        COOKIE_SECURE: "true",
        JWT_SECRET: "replace_with_at_least_32_random_characters",
      }),
    ).toThrow("JWT_SECRET must not use an example or test value in production");
  });
});
