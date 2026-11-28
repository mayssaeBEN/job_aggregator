import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { MemoryApplicationRepository } from "../helpers/memory-application-repository.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";
import { testEnv } from "../helpers/test-env.js";

const applicationSchema = z.object({
  id: z.uuid(),
  status: z.enum(["TO_APPLY", "APPLIED", "INTERVIEW", "ACCEPTED", "REJECTED"]),
  notes: z.string().nullable(),
  appliedAt: z.iso.datetime().nullable(),
  offer: z.object({ id: z.uuid() }),
});
const responseSchema = z.object({ data: applicationSchema });
const listSchema = z.object({ data: z.array(applicationSchema) });

describe("applications API", () => {
  const offer = makeOffer();
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(testEnv, createLogger(testEnv), {
      authRepository: new MemoryAuthRepository(),
      applicationRepository: new MemoryApplicationRepository([offer]),
    });
  });

  async function registeredAgent(email: string) {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "A-strong-pass1!" })
      .expect(201);
    return agent;
  }

  it("protects all application routes", async () => {
    await request(app).get("/api/applications").expect(401);
    await request(app).post("/api/applications").send({ offerId: offer.id }).expect(401);
    await request(app)
      .patch("/api/applications/40000000-0000-4000-8000-000000000001")
      .send({ status: "APPLIED" })
      .expect(401);
  });

  it("creates, lists, updates and removes an application", async () => {
    const agent = await registeredAgent("application@example.com");
    const createdResponse = await agent
      .post("/api/applications")
      .send({ offerId: offer.id, notes: "Adapter le CV" })
      .expect(201);
    const created = responseSchema.parse(createdResponse.body).data;
    expect(created).toMatchObject({ status: "TO_APPLY", notes: "Adapter le CV", appliedAt: null });

    expect(listSchema.parse((await agent.get("/api/applications").expect(200)).body).data).toHaveLength(
      1,
    );
    const updated = responseSchema.parse(
      (
        await agent
          .patch(`/api/applications/${created.id}`)
          .send({ status: "APPLIED", notes: "Envoyée le matin" })
          .expect(200)
      ).body,
    ).data;
    expect(updated.status).toBe("APPLIED");
    expect(updated.appliedAt).not.toBeNull();

    await agent.delete(`/api/applications/${created.id}`).expect(204);
    expect(listSchema.parse((await agent.get("/api/applications").expect(200)).body).data).toEqual([]);
    await agent.delete(`/api/applications/${created.id}`).expect(404);
  });

  it("does not duplicate the same offer and validates inputs", async () => {
    const agent = await registeredAgent("application-duplicate@example.com");
    await agent.post("/api/applications").send({ offerId: offer.id }).expect(201);
    await agent.post("/api/applications").send({ offerId: offer.id }).expect(201);
    expect(listSchema.parse((await agent.get("/api/applications").expect(200)).body).data).toHaveLength(
      1,
    );
    await agent.post("/api/applications").send({ offerId: "invalid" }).expect(400);
    await agent
      .post("/api/applications")
      .send({ offerId: offer.id, status: "UNKNOWN" })
      .expect(400);
  });

  it("returns 404 for an unknown offer", async () => {
    const agent = await registeredAgent("application-missing@example.com");
    const response = await agent
      .post("/api/applications")
      .send({ offerId: "99999999-9999-4999-8999-999999999999" })
      .expect(404);
    expect(z.object({ error: z.object({ code: z.string() }) }).parse(response.body).error.code).toBe(
      "OFFER_NOT_FOUND",
    );
  });

  it("strictly isolates applications between users", async () => {
    const alice = await registeredAgent("alice-application@example.com");
    const bob = await registeredAgent("bob-application@example.com");
    const created = responseSchema.parse(
      (await alice.post("/api/applications").send({ offerId: offer.id }).expect(201)).body,
    ).data;

    expect(listSchema.parse((await bob.get("/api/applications").expect(200)).body).data).toEqual([]);
    await bob.patch(`/api/applications/${created.id}`).send({ status: "REJECTED" }).expect(404);
    await bob.delete(`/api/applications/${created.id}`).expect(404);
    expect(
      responseSchema.parse(
        (await alice.patch(`/api/applications/${created.id}`).send({ notes: null }).expect(200)).body,
      ).data.status,
    ).toBe("TO_APPLY");
  });
});
