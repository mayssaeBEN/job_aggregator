import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import type {
  AdminOfferPageOptions,
  AdminOfferStatus,
  AdminPageOptions,
  AdminRepository,
  AdminUserRecord,
} from "../../src/modules/admin/admin.types.js";
import type { OfferRecord } from "../../src/modules/offers/offer.types.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { makeOffer } from "../helpers/memory-offer-repository.js";
import { testEnv } from "../helpers/test-env.js";

const credentials = {
  name: "Admin Demo",
  email: "admin.1@epitech.eu",
  password: "A-strong-pass1!",
};

const offerListResponseSchema = z.object({
  data: z.array(z.object({ id: z.string(), status: z.string() }).passthrough()),
  meta: z.object({ total: z.number() }).passthrough(),
});

const offerResponseSchema = z.object({
  data: z.object({ id: z.string(), status: z.string() }).passthrough(),
});

class MemoryAdminRepository implements AdminRepository {
  constructor(
    private readonly users: AdminUserRecord[],
    private readonly offers: OfferRecord[],
  ) {}

  findUsersPage({ skip, take }: AdminPageOptions) {
    return Promise.resolve({
      users: this.users.slice(skip, skip + take),
      total: this.users.length,
    });
  }

  findOffersPage({ skip, take, status }: AdminOfferPageOptions) {
    const matching = status
      ? this.offers.filter((offer) => offer.status === status)
      : this.offers;
    return Promise.resolve({
      offers: matching.slice(skip, skip + take),
      total: matching.length,
    });
  }

  updateOfferStatus(id: string, status: AdminOfferStatus) {
    const offer = this.offers.find((candidate) => candidate.id === id);
    if (!offer) return Promise.resolve(null);
    offer.status = status;
    offer.updatedAt = new Date();
    return Promise.resolve(offer);
  }
}

describe("admin API", () => {
  let authRepository: MemoryAuthRepository;
  let adminRepository: MemoryAdminRepository;
  let app: ReturnType<typeof createApp>;
  let offers: OfferRecord[];

  beforeEach(() => {
    const now = new Date("2026-07-28T10:00:00.000Z");
    authRepository = new MemoryAuthRepository();
    offers = [
      makeOffer(1),
      makeOffer(2, { status: "ARCHIVED" }),
      makeOffer(3, { status: "EXPIRED" }),
    ];
    adminRepository = new MemoryAdminRepository(
      [
        {
          id: "00000000-0000-4000-8000-000000000101",
          email: "user@example.com",
          name: "User Demo",
          location: null,
          role: "USER",
          createdAt: now,
          updatedAt: now,
        },
      ],
      offers,
    );
    app = createApp(testEnv, createLogger(testEnv), {
      adminRepository,
      authRepository,
    });
  });

  async function adminAgent() {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send(credentials).expect(201);
    authRepository.promoteToAdmin(credentials.email);
    return agent;
  }

  it("rejects requests without a valid session", async () => {
    const response = await request(app).get("/api/admin/users").expect(401);
    expect(response.body).toMatchObject({ error: { code: "AUTHENTICATION_REQUIRED" } });
  });

  it("rejects authenticated users without the ADMIN role", async () => {
    const agent = request.agent(app);
    await agent
      .post("/api/auth/register")
      .send({ ...credentials, email: "regular@example.com" })
      .expect(201);

    const response = await agent.get("/api/admin/users").expect(403);
    expect(response.body).toMatchObject({ error: { code: "ADMIN_REQUIRED" } });
  });

  it("lists users without exposing authentication secrets", async () => {
    const agent = await adminAgent();
    const response = await agent.get("/api/admin/users").expect(200);

    expect(response.body).toMatchObject({
      data: [{ email: "user@example.com", role: "USER" }],
      meta: { page: 1, limit: 20, total: 1 },
    });
    expect(JSON.stringify(response.body)).not.toContain("password");
    expect(JSON.stringify(response.body)).not.toContain("sessionVersion");
  });

  it("lists offers of every status and supports status filtering", async () => {
    const agent = await adminAgent();
    const all = await agent.get("/api/admin/offers").expect(200);
    const archived = await agent.get("/api/admin/offers?status=ARCHIVED").expect(200);
    const allBody = offerListResponseSchema.parse(all.body);
    const archivedBody = offerListResponseSchema.parse(archived.body);

    expect(allBody.meta.total).toBe(3);
    expect(archivedBody.data).toHaveLength(1);
    expect(archivedBody.data[0]).toMatchObject({ id: offers[1]!.id, status: "ARCHIVED" });
  });

  it("changes an offer status", async () => {
    const agent = await adminAgent();
    const response = await agent
      .patch(`/api/admin/offers/${offers[0]!.id}/status`)
      .send({ status: "ARCHIVED" })
      .expect(200);
    const body = offerResponseSchema.parse(response.body);

    expect(body.data).toMatchObject({ id: offers[0]!.id, status: "ARCHIVED" });
    expect(offers[0]!.status).toBe("ARCHIVED");
  });

  it("rejects unknown offers and invalid statuses", async () => {
    const agent = await adminAgent();
    await agent
      .patch("/api/admin/offers/00000000-0000-4000-8000-999999999999/status")
      .send({ status: "ARCHIVED" })
      .expect(404);
    await agent
      .patch(`/api/admin/offers/${offers[0]!.id}/status`)
      .send({ status: "DELETED" })
      .expect(400);
  });
});
