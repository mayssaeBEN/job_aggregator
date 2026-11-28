import "dotenv/config";

import { z } from "zod";

const booleanString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:5173"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  BODY_LIMIT: z.string().min(1).default("100kb"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  // "true" / "false", or the number of trusted proxy hops (e.g. "1" behind a single load balancer).
  TRUST_PROXY: z
    .union([z.enum(["true", "false"]), z.string().regex(/^\d+$/)])
    .default("false")
    .transform((value) => (value === "true" ? true : value === "false" ? false : Number(value))),
  DATABASE_URL: z.string().refine(
    (value) => URL.canParse(value) && new URL(value).protocol === "mysql:",
    "DATABASE_URL must be a valid MySQL connection string",
  ),
  JWT_SECRET: z.string().min(32),
  JWT_TTL_SECONDS: z.coerce.number().int().min(300).max(86_400).default(3_600),
  JWT_ISSUER: z.string().min(1).default("job-aggregator-api"),
  JWT_AUDIENCE: z.string().min(1).default("job-aggregator-client"),
  AUTH_COOKIE_NAME: z.string().regex(/^[A-Za-z0-9_-]+$/).default("jobaggregator_session"),
  COOKIE_SECURE: booleanString,
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  // Optional: folder of the built frontend, served by the API (single-server demo deployment).
  FRONTEND_DIST_DIR: z.string().min(1).optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

const unsafeProductionSecrets = new Set([
  "replace_with_at_least_32_random_characters",
  "change_this_with_at_least_32_random_characters",
  "test-secret-that-is-at-least-32-characters-long",
]);

export function parseEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join(", ");

    throw new Error(`Invalid environment configuration: ${details}`);
  }

  if (result.data.NODE_ENV === "production" && source.FRONTEND_ORIGIN === undefined) {
    throw new Error(
      "Invalid environment configuration: FRONTEND_ORIGIN must be explicitly set in production",
    );
  }

  if (
    result.data.NODE_ENV === "production" &&
    new URL(result.data.FRONTEND_ORIGIN).protocol !== "https:"
  ) {
    throw new Error(
      "Invalid environment configuration: FRONTEND_ORIGIN must use HTTPS in production",
    );
  }

  if (result.data.NODE_ENV === "production" && !result.data.COOKIE_SECURE) {
    throw new Error("Invalid environment configuration: COOKIE_SECURE must be true in production");
  }

  if (
    result.data.NODE_ENV === "production" &&
    unsafeProductionSecrets.has(result.data.JWT_SECRET)
  ) {
    throw new Error(
      "Invalid environment configuration: JWT_SECRET must not use an example or test value in production",
    );
  }

  if (result.data.COOKIE_SAME_SITE === "none" && !result.data.COOKIE_SECURE) {
    throw new Error(
      "Invalid environment configuration: COOKIE_SECURE must be true when COOKIE_SAME_SITE is none",
    );
  }

  return result.data;
}
