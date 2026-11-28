import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { MemoryFavoriteRepository } from "../helpers/memory-favorite-repository.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";
import { testEnv } from "../helpers/test-env.js";

const password = "A-strong-pass1!";
const favoriteSchema = z.object({
  offer: z.object({ id: z.string(), title: z.string() }),
  favoritedAt: z.iso.datetime(),
});
const favoriteListSchema = z.object({ data: z.array(favoriteSchema) });

describe("favorites API", () => {
  const offer = makeOffer();
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(testEnv, createLogger(testEnv), {
      authRepository: new MemoryAuthRepository(),
      favoriteRepository: new MemoryFavoriteRepository([offer]),
    });
  });

  async function registeredAgent(email: string) {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({ name: "Test User", email, password }).expect(201);
    return agent;
  }

  it("protects every favorite route", async () => {
    await request(app).get("/api/favorites").expect(401);
    await request(app).post(`/api/favorites/${offer.id}`).expect(401);
    await request(app).delete(`/api/favorites/${offer.id}`).expect(401);
  });

  it("adds, lists and removes a favorite", async () => {
    const agent = await registeredAgent("favorite@example.com");
    const created = await agent.post(`/api/favorites/${offer.id}`).expect(201);

    expect(z.object({ data: favoriteSchema }).parse(created.body)).toMatchObject({
      data: { offer: { id: offer.id, title: offer.title } },
    });
    const list = await agent.get("/api/favorites").expect(200);
    expect(favoriteListSchema.parse(list.body).data).toHaveLength(1);

    await agent.delete(`/api/favorites/${offer.id}`).expect(204);
    expect(favoriteListSchema.parse((await agent.get("/api/favorites").expect(200)).body).data).toEqual(
      [],
    );
    await agent.delete(`/api/favorites/${offer.id}`).expect(204);
  });

  it("is idempotent and does not duplicate a favorite", async () => {
    const agent = await registeredAgent("duplicate@example.com");
    await agent.post(`/api/favorites/${offer.id}`).expect(201);
    await agent.post(`/api/favorites/${offer.id}`).expect(201);

    expect(
      favoriteListSchema.parse((await agent.get("/api/favorites").expect(200)).body).data,
    ).toHaveLength(1);
  });

  it("returns 404 for an unknown offer and validates identifiers", async () => {
    const agent = await registeredAgent("missing@example.com");
    const missing = await agent
      .post("/api/favorites/99999999-9999-4999-8999-999999999999")
      .expect(404);
    expect(missing.body).toMatchObject({ error: { code: "OFFER_NOT_FOUND" } });
    await agent.post("/api/favorites/not-an-id").expect(400);
  });

  it("strictly isolates favorites between users", async () => {
    const alice = await registeredAgent("alice-favorite@example.com");
    const bob = await registeredAgent("bob-favorite@example.com");
    await alice.post(`/api/favorites/${offer.id}`).expect(201);

    expect(
      favoriteListSchema.parse((await alice.get("/api/favorites").expect(200)).body).data,
    ).toHaveLength(1);
    expect(
      favoriteListSchema.parse((await bob.get("/api/favorites").expect(200)).body).data,
    ).toEqual([]);
    await bob.delete(`/api/favorites/${offer.id}`).expect(204);
    expect(
      favoriteListSchema.parse((await alice.get("/api/favorites").expect(200)).body).data,
    ).toHaveLength(1);
  });
});
