import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma";
import { PASSWORD, client, resetDb, server, signUp } from "./helpers";

beforeEach(resetDb);

describe("POST /auth/register", () => {
  it("creates a user, hashes the password and sets httpOnly cookies", async () => {
    const c = client();
    const res = await c.post("/auth/register", { name: "Ada", email: "Ada@Example.com", password: PASSWORD });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: "Ada", email: "ada@example.com" });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);

    const cookies = (res.headers["set-cookie"] as unknown as string[]).join(";");
    expect(cookies).toMatch(/flowdesk_access=.*HttpOnly/i);
    expect(cookies).toMatch(/flowdesk_refresh=.*HttpOnly/i);
    expect(cookies).toMatch(/SameSite=Lax/i);

    const row = await prisma.user.findUnique({ where: { email: "ada@example.com" } });
    expect(row?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(row?.passwordHash).not.toBe(PASSWORD);
  });

  it("rejects duplicate emails (case-insensitively) with 409", async () => {
    await client().post("/auth/register", { name: "Ada", email: "ada@example.com", password: PASSWORD });
    const res = await client().post("/auth/register", { name: "Ada 2", email: "ADA@example.com", password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, code: "CONFLICT" });
  });

  it("returns 422 with field errors for invalid input", async () => {
    const res = await client().post("/auth/register", { name: "A", email: "bad", password: "x" });
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(["name", "email", "password"]));
  });
});

describe("login / me / logout", () => {
  it("logs in, returns the current user, then logs out and revokes the session", async () => {
    const { c, email } = await signUp("Grace");
    const fresh = client();

    expect((await fresh.get("/auth/me")).status).toBe(401);

    const login = await fresh.post("/auth/login", { email: email.toUpperCase(), password: PASSWORD });
    expect(login.status).toBe(200);

    const me = await fresh.get("/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe(email);

    const refreshCookie = (login.headers["set-cookie"] as unknown as string[]).find((x) => x.startsWith("flowdesk_refresh="))!;

    expect((await fresh.post("/auth/logout")).status).toBe(200);
    expect((await fresh.get("/auth/me")).status).toBe(401);

    // The server-side session is revoked, not merely the cookie deleted.
    const replay = await request(server).post("/api/v1/auth/refresh").set("X-Requested-With", "flowdesk").set("Cookie", refreshCookie.split(";")[0]);
    expect(replay.status).toBe(401);
    void c;
  });

  it("returns the same error for wrong password and unknown email", async () => {
    const { email } = await signUp("Linus");
    const wrong = await client().post("/auth/login", { email, password: "Wrong-pass1" });
    const unknown = await client().post("/auth/login", { email: "ghost@example.com", password: "Wrong-pass1" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it("rejects a tampered access cookie", async () => {
    const res = await request(server).get("/api/v1/auth/me").set("Cookie", "flowdesk_access=garbage");
    expect(res.status).toBe(401);
  });
});

describe("refresh tokens", () => {
  it("rotates the refresh token and detects re-use by revoking all sessions", async () => {
    const { c } = await signUp("Rotator");
    const before = await prisma.session.findMany();
    expect(before).toHaveLength(1);

    // Capture the original refresh cookie from a fresh login
    const login = await request(server)
      .post("/api/v1/auth/login")
      .set("X-Requested-With", "flowdesk")
      .send({ email: (await prisma.user.findFirstOrThrow()).email, password: PASSWORD });
    const original = (login.headers["set-cookie"] as unknown as string[]).find((x) => x.startsWith("flowdesk_refresh="))!.split(";")[0];

    const rotated = await request(server).post("/api/v1/auth/refresh").set("X-Requested-With", "flowdesk").set("Cookie", original);
    expect(rotated.status).toBe(200);
    const next = (rotated.headers["set-cookie"] as unknown as string[]).find((x) => x.startsWith("flowdesk_refresh="))!.split(";")[0];
    expect(next).not.toBe(original);

    // Re-using the old token is treated as theft
    const reuse = await request(server).post("/api/v1/auth/refresh").set("X-Requested-With", "flowdesk").set("Cookie", original);
    expect(reuse.status).toBe(401);
    const stillValid = await request(server).post("/api/v1/auth/refresh").set("X-Requested-With", "flowdesk").set("Cookie", next);
    expect(stillValid.status).toBe(401);
    expect(await prisma.session.count({ where: { revokedAt: null } })).toBe(0);

    // the first agent's own session was also revoked
    expect((await c.post("/auth/refresh")).status).toBe(401);
  });

  it("rejects refresh without a cookie", async () => {
    expect((await client().post("/auth/refresh")).status).toBe(401);
  });
});

describe("account management", () => {
  it("updates the profile name", async () => {
    const { c } = await signUp("Old Name");
    const res = await c.patch("/auth/me", { name: "New Name" });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe("New Name");
  });

  it("changes password, revoking other sessions", async () => {
    const { c, email } = await signUp("Pw");
    const other = client();
    await other.post("/auth/login", { email, password: PASSWORD });

    expect((await c.post("/auth/me/password", { currentPassword: "nope-nope1", newPassword: "Brand-new-pass1" })).status).toBe(400);
    expect((await c.post("/auth/me/password", { currentPassword: PASSWORD, newPassword: "Brand-new-pass1" })).status).toBe(200);

    expect((await c.get("/auth/me")).status).toBe(200); // current device stays signed in
    expect((await other.post("/auth/refresh")).status).toBe(401); // others are signed out
    expect((await client().post("/auth/login", { email, password: PASSWORD })).status).toBe(401);
    expect((await client().post("/auth/login", { email, password: "Brand-new-pass1" })).status).toBe(200);
  });
});

describe("CSRF / origin protection", () => {
  it("rejects state-changing requests without the custom header", async () => {
    const res = await request(server).post("/api/v1/auth/login").send({ email: "a@b.co", password: "x" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("CSRF_HEADER");
  });

  it("rejects requests from a foreign Origin even with the header", async () => {
    const res = await request(server)
      .post("/api/v1/auth/login")
      .set("X-Requested-With", "flowdesk")
      .set("Origin", "https://evil.example")
      .send({ email: "a@b.co", password: "x" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("CSRF_ORIGIN");
  });

  it("allows the configured client origin", async () => {
    const res = await request(server)
      .post("/api/v1/auth/login")
      .set("X-Requested-With", "flowdesk")
      .set("Origin", "http://localhost:5173")
      .send({ email: "a@b.co", password: "x" });
    expect(res.status).toBe(401); // got past CSRF, failed on credentials
  });
});

describe("platform", () => {
  it("serves a health check including database state", async () => {
    const res = await request(server).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.database).toBe("up");
  });

  it("returns a JSON 404 for unknown routes and malformed JSON as 400", async () => {
    expect((await request(server).get("/api/v1/nope")).status).toBe(404);
    const bad = await request(server).post("/api/v1/auth/login").set("X-Requested-With", "flowdesk").set("Content-Type", "application/json").send("{oops");
    expect(bad.status).toBe(400);
  });
});
