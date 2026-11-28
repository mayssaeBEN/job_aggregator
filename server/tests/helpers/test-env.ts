import type { AppEnv } from "../../src/config/env.js";

export const testEnv: AppEnv = {
  NODE_ENV: "test",
  PORT: 3000,
  FRONTEND_ORIGIN: "http://localhost:5173",
  LOG_LEVEL: "silent",
  BODY_LIMIT: "1kb",
  RATE_LIMIT_WINDOW_MS: 60_000,
  RATE_LIMIT_MAX: 100,
  TRUST_PROXY: false,
  DATABASE_URL: "mysql://test:test@localhost:3306/jobaggregator_test",
  JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
  JWT_TTL_SECONDS: 3600,
  JWT_ISSUER: "job-aggregator-api-test",
  JWT_AUDIENCE: "job-aggregator-client-test",
  AUTH_COOKIE_NAME: "jobaggregator_session",
  COOKIE_SECURE: false,
  COOKIE_SAME_SITE: "lax",
};
