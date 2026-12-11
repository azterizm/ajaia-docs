import assert from "node:assert/strict";

const baseUrl = (
  process.env.LIVE_URL ?? "https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com"
).replace(/\/$/, "");

async function login(email) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo1234" }),
  });
  assert.equal(response.status, 200, `Login failed for ${email}`);
  const setCookie = response.headers.get("set-cookie") ?? "";
  assert(setCookie.includes("HttpOnly"), "Session cookie must be HttpOnly");
  assert(setCookie.includes("Secure"), "Production session cookie must be Secure");
  assert(setCookie.includes("SameSite=Lax"), "Session cookie must be SameSite=Lax");
  return setCookie.split(";")[0];
}

// 1. SPA root HTML
const spaResponse = await fetch(`${baseUrl}/`);
assert.equal(spaResponse.status, 200);
const spaHtml = await spaResponse.text();
assert(spaHtml.includes('<div id="root"></div>'), "SPA root div missing");
assert(spaHtml.includes("Ajaia Docs"), "SPA title missing");

// 2. Health & Postgres check
const healthResponse = await fetch(`${baseUrl}/api/health`);
assert.equal(healthResponse.status, 200);
const health = await healthResponse.json();
assert.equal(health.data.status, "ok");
assert.equal(health.data.database, "ready");

// 3. Unauthenticated guard & seeded users
const unauthDocs = await fetch(`${baseUrl}/api/documents`);
assert.equal(unauthDocs.status, 401);

const usersResponse = await fetch(`${baseUrl}/api/auth/users`);
assert.equal(usersResponse.status, 200);
const usersBody = await usersResponse.json();
assert.equal(usersBody.data.length, 3);

// 4. Auth session + CRUD + XSS sanitization + RBAC
const mayaCookie = await login("maya@ajaia.demo");
const meResponse = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: mayaCookie } });
assert.equal(meResponse.status, 200);
const meBody = await meResponse.json();
assert.equal(meBody.data.email, "maya@ajaia.demo");

const createResponse = await fetch(`${baseUrl}/api/documents`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: mayaCookie },
  body: JSON.stringify({ title: "Live API Check" }),
});
assert.equal(createResponse.status, 201);
const created = (await createResponse.json()).data;

try {
  const patchResponse = await fetch(`${baseUrl}/api/documents/${created.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: mayaCookie },
    body: JSON.stringify({
      contentHtml: '<p>Verified live</p><script>alert("xss")</script>',
    }),
  });
  assert.equal(patchResponse.status, 200);
  const patched = (await patchResponse.json()).data;
  assert(patched.contentHtml.includes("<p>Verified live</p>"));
  assert(!patched.contentHtml.includes("<script>"));

  const shareResponse = await fetch(`${baseUrl}/api/documents/${created.id}/shares`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: mayaCookie },
    body: JSON.stringify({ email: "sam@ajaia.demo", permission: "viewer" }),
  });
  assert.equal(shareResponse.status, 201);

  const samCookie = await login("sam@ajaia.demo");
  const samPatch = await fetch(`${baseUrl}/api/documents/${created.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: samCookie },
    body: JSON.stringify({ title: "Blocked" }),
  });
  assert.equal(samPatch.status, 403);
} finally {
  const delResponse = await fetch(`${baseUrl}/api/documents/${created.id}`, {
    method: "DELETE",
    headers: { Cookie: mayaCookie },
  });
  assert.equal(delResponse.status, 204);
}

console.log("live API verification passed");
