import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseContext } from "../db";
import { login, type TestAgent, testContext } from "./helpers";

let app: Express;
let database: DatabaseContext;
let maya: TestAgent;
let sam: TestAgent;

beforeAll(async () => {
  const context = await testContext();
  app = context.app;
  database = context.database;
  maya = request.agent(app);
  sam = request.agent(app);
  await login(maya);
  await login(sam, "sam@ajaia.demo");
});
afterAll(() => database.close());

describe("authentication and seeded workspace", () => {
  it("lists public teammates without password hashes", async () => {
    const response = await request(app).get("/api/auth/users").expect(200);
    expect(response.body.data).toHaveLength(3);
    expect(response.body.data[0]).not.toHaveProperty("passwordHash");
  });
  it("rejects anonymous and invalid sessions", async () => {
    await request(app).get("/api/auth/me").expect(401);
    await request(app)
      .post("/api/auth/login")
      .send({ email: "maya@ajaia.demo", password: "wrong" })
      .expect(401);
  });
  it("supports real login, current user, demo switching, and logout", async () => {
    const agent = request.agent(app);
    await login(agent, "alex@ajaia.demo");
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.data.email).toBe("alex@ajaia.demo");
    const switched = await agent.post("/api/auth/switch").send({ userId: "usr_sam" }).expect(200);
    expect(switched.body.data.id).toBe("usr_sam");
    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });
  it("separates owned and shared seeded documents", async () => {
    const owned = await maya.get("/api/documents").expect(200);
    expect(owned.body.data.owned.map((item: { title: string }) => item.title)).toContain(
      "Q3 Launch Brief",
    );
    expect(owned.body.data.sharedWithMe[0].title).toBe("API Architecture Spec");
    expect(owned.body.data.sharedWithMe[0].accessRole).toBe("viewer");
    const isolated = await sam.get("/api/documents").expect(200);
    expect(isolated.body.data.owned).toHaveLength(0);
    expect(isolated.body.data.sharedWithMe).toHaveLength(0);
  });
});

describe("document CRUD and sanitization", () => {
  it("creates, reads, updates, lists, and deletes a document", async () => {
    const created = await maya
      .post("/api/documents")
      .send({ title: "Integration Brief" })
      .expect(201);
    const id = created.body.data.id;
    expect(created.body.data.contentHtml).toBe("<p></p>");
    const updated = await maya
      .patch("/api/documents/" + id)
      .send({
        title: "Launch Plan",
        contentHtml: "<h1>Plan</h1><p><strong>Ready</strong> <u>today</u></p><ol><li>One</li></ol>",
      })
      .expect(200);
    expect(updated.body.data.contentPreview).toContain("Ready today");
    const read = await maya.get("/api/documents/" + id).expect(200);
    expect(read.body.data.contentHtml).toContain("<u>today</u>");
    expect(read.body.data.title).toBe("Launch Plan");
    const list = await maya.get("/api/documents?q=launch").expect(200);
    expect(list.body.data.owned.some((item: { id: string }) => item.id === id)).toBe(true);
    await maya.delete("/api/documents/" + id).expect(204);
    await maya.get("/api/documents/" + id).expect(404);
  });
  it("removes executable HTML and unsupported attributes on the server", async () => {
    const created = await maya.post("/api/documents").send({ title: "XSS Check" }).expect(201);
    const id = created.body.data.id;
    const response = await maya
      .patch("/api/documents/" + id)
      .send({
        contentHtml:
          '<h1 onclick="steal()">Safe</h1><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">link</a><p><strong>Keep me</strong></p>',
      })
      .expect(200);
    expect(response.body.data.contentHtml).not.toContain("script");
    expect(response.body.data.contentHtml).not.toContain("onclick");
    expect(response.body.data.contentHtml).not.toContain("<img");
    expect(response.body.data.contentHtml).not.toContain("<a");
    expect(response.body.data.contentHtml).toContain("<strong>Keep me</strong>");
    await maya.delete("/api/documents/" + id).expect(204);
  });
  it("validates malformed updates and empty titles", async () => {
    await maya.patch("/api/documents/doc_q3_launch").send({}).expect(400);
    await maya.patch("/api/documents/doc_q3_launch").send({ title: "" }).expect(400);
  });
});

describe("sharing and server-side RBAC", () => {
  it("enforces viewer, editor, owner, unshared, and revoked access", async () => {
    const created = await maya
      .post("/api/documents")
      .send({ title: "Permissions Lab" })
      .expect(201);
    const id = created.body.data.id;
    await sam.get("/api/documents/" + id).expect(403);
    await maya
      .post("/api/documents/" + id + "/shares")
      .send({ email: "sam@ajaia.demo", permission: "viewer" })
      .expect(201);
    const viewer = await sam.get("/api/documents/" + id).expect(200);
    expect(viewer.body.data.accessRole).toBe("viewer");
    expect(viewer.body.data.shares).toEqual([]);
    await sam
      .patch("/api/documents/" + id)
      .send({ title: "Blocked" })
      .expect(403);
    await sam.delete("/api/documents/" + id).expect(403);
    await sam.get("/api/documents/" + id + "/shares").expect(403);
    await maya
      .patch("/api/documents/" + id + "/shares/usr_sam")
      .send({ permission: "editor" })
      .expect(200);
    await sam
      .patch("/api/documents/" + id)
      .send({ contentHtml: "<p>Sam was here</p>" })
      .expect(200);
    await sam.delete("/api/documents/" + id).expect(403);
    await sam
      .post("/api/documents/" + id + "/shares")
      .send({ email: "alex@ajaia.demo", permission: "viewer" })
      .expect(403);
    const sharedList = await sam.get("/api/documents").expect(200);
    expect(sharedList.body.data.sharedWithMe.some((item: { id: string }) => item.id === id)).toBe(
      true,
    );
    await maya.delete("/api/documents/" + id + "/shares/usr_sam").expect(204);
    await sam.get("/api/documents/" + id).expect(403);
    const revokedList = await sam.get("/api/documents").expect(200);
    expect(revokedList.body.data.sharedWithMe.some((item: { id: string }) => item.id === id)).toBe(
      false,
    );
    await maya.delete("/api/documents/" + id).expect(204);
  });
  it("rejects self-sharing and unknown teammates", async () => {
    await maya
      .post("/api/documents/doc_q3_launch/shares")
      .send({ email: "maya@ajaia.demo", permission: "viewer" })
      .expect(400);
    await maya
      .post("/api/documents/doc_q3_launch/shares")
      .send({ email: "nobody@ajaia.demo", permission: "viewer" })
      .expect(404);
  });
});
