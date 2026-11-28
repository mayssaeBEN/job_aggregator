import { Router } from "express";

export type DatabaseHealthCheck = () => Promise<void>;

const noDatabaseCheck: DatabaseHealthCheck = () => Promise.resolve();

export function createHealthRouter(checkDatabase: DatabaseHealthCheck = noDatabaseCheck) {
  const router = Router();

  router.get("/", async (_request, response) => {
    await checkDatabase();

    response.status(200).json({
      data: {
        status: "ok",
        database: "up",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      },
    });
  });

  return router;
}
