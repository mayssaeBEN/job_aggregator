import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { createLogger } from "../../src/lib/logger.js";
import { MemoryAuthRepository } from "../helpers/memory-auth-repository.js";
import { testEnv } from "../helpers/test-env.js";

const validUser = {
  name: "Alice Martin",
  email: "Alice@Example.com",
  password: "A-strong-pass1!",
};

describe("authentication API", () => {
  let repository: MemoryAuthRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new MemoryAuthRepository();
    app = createApp(testEnv, createLogger(testEnv), { authRepository: repository });
  });

  it("registers a user, normalizes the email and sets a protected cookie", async () => {
    const response = await request(app).post("/api/auth/register").send(validUser).expect(201);

    expect(response.body).toMatchObject({
      data: { user: { name: validUser.name, email: "alice@example.com", role: "USER" } },
    });
    expect(JSON.stringify(response.body)).not.toContain("password");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.get("Set-Cookie")?.[0]).toContain("HttpOnly");
    expect(response.get("Set-Cookie")?.[0]).toContain("SameSite=Lax");
  });

  it("rejects a duplicate normalized email", async () => {
    await request(app).post("/api/auth/register").send(validUser).expect(201);
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, email: "  ALICE@example.com " })
      .expect(409);

    expect(response.body).toMatchObject({ error: { code: "EMAIL_ALREADY_USED" } });
  });

  it("rejects an invalid password without revealing which credential failed", async () => {
    await request(app).post("/api/auth/register").send(validUser).expect(201);
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "incorrect" })
      .expect(401);

    expect(response.body).toMatchObject({
      error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" },
    });
  });

  it("logs in and returns the current user", async () => {
    await request(app).post("/api/auth/register").send(validUser).expect(201);
    const agent = request.agent(app);
    await agent
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password })
      .expect(200);
    const response = await agent.get("/api/auth/me").expect(200);

    expect(response.body).toMatchObject({ data: { user: { email: "alice@example.com" } } });
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("rejects protected routes without a session", async () => {
    const response = await request(app).get("/api/auth/me").expect(401);
    expect(response.body).toMatchObject({ error: { code: "AUTHENTICATION_REQUIRED" } });
  });

  it("rejects a forged session token", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${testEnv.AUTH_COOKIE_NAME}=not-a-valid-token`)
      .expect(401);
    expect(response.body).toMatchObject({ error: { code: "INVALID_SESSION" } });
  });

  it("logs out, revokes the session and clears the cookie", async () => {
    await request(app).post("/api/auth/register").send(validUser).expect(201);
    const agent = request.agent(app);
    const login = await agent
      .post("/api/auth/login")
      .send({ email: validUser.email, password: validUser.password })
      .expect(200);
    const sessionCookie = login.get("Set-Cookie")?.[0]?.split(";")[0];
    if (!sessionCookie) throw new Error("Expected a session cookie");
    const logout = await agent.post("/api/auth/logout").expect(204);

    expect(logout.get("Set-Cookie")?.[0]).toContain("Expires=Thu, 01 Jan 1970");
    await agent.get("/api/auth/me").expect(401);
    const revoked = await request(app).get("/api/auth/me").set("Cookie", sessionCookie).expect(401);
    expect(revoked.body).toMatchObject({ error: { code: "INVALID_SESSION" } });
  });

  it("rejects weak passwords and unexpected properties", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ ...validUser, password: "weak", admin: true })
      .expect(400);
  });
});
