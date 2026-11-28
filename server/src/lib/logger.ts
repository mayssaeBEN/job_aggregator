import pino, { type Logger } from "pino";

import type { AppEnv } from "../config/env.js";

export function createLogger(env: AppEnv): Logger {
  return pino({
    level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body.password",
        "req.body.passwordHash",
        "req.body.token",
        "res.headers.set-cookie",
        "password",
        "passwordHash",
        "token",
      ],
      censor: "[REDACTED]",
    },
  });
}
