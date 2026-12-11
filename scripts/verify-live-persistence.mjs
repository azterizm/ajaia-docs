import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const baseUrl = (
  process.env.LIVE_URL ?? "https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com"
).replace(/\/$/, "");
const appName = process.env.HEROKU_APP ?? "ajaia-docs-assessment";

async function login(email) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo1234" }),
  });
  assert.equal(response.status, 200, `Login failed for ${email}`);
  return response.headers.get("set-cookie").split(";")[0];
}

async function waitForHealth() {
  for (let attempt = 0; attempt < 45; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        const body = await response.json();
        if (body?.data?.status === "ok" && body?.data?.database === "ready") return;
      }
    } catch {
      /* Dyno is restarting. */
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error("Heroku app did not become healthy after restart");
}

const markerTitle = `Heroku Restart Check ${Date.now()}`;
const markerHtml = "<h2>Restart Persistence</h2><p>Saved to managed Postgres.</p>";

let mayaCookie = await login("maya@ajaia.demo");
const createResponse = await fetch(`${baseUrl}/api/documents`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: mayaCookie },
  body: JSON.stringify({ title: markerTitle }),
});
assert.equal(createResponse.status, 201);
const doc = (await createResponse.json()).data;

try {
  const patchResponse = await fetch(`${baseUrl}/api/documents/${doc.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: mayaCookie },
    body: JSON.stringify({ contentHtml: markerHtml }),
  });
  assert.equal(patchResponse.status, 200);

  const shareResponse = await fetch(`${baseUrl}/api/documents/${doc.id}/shares`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: mayaCookie },
    body: JSON.stringify({ email: "sam@ajaia.demo", permission: "viewer" }),
  });
  assert.equal(shareResponse.status, 201);

  execFileSync("heroku", ["restart", "-a", appName], { stdio: "inherit" });
  await waitForHealth();

  mayaCookie = await login("maya@ajaia.demo");
  const getDoc = await fetch(`${baseUrl}/api/documents/${doc.id}`, {
    headers: { Cookie: mayaCookie },
  });
  assert.equal(getDoc.status, 200);
  const loaded = (await getDoc.json()).data;
  assert.equal(loaded.title, markerTitle);
  assert(loaded.contentHtml.includes("Saved to managed Postgres."));

  const samCookie = await login("sam@ajaia.demo");
  const samDocs = await fetch(`${baseUrl}/api/documents`, {
    headers: { Cookie: samCookie },
  });
  assert.equal(samDocs.status, 200);
  const samList = (await samDocs.json()).data;
  assert(
    samList.sharedWithMe.some((item) => item.id === doc.id && item.accessRole === "viewer"),
    "Sharing grant must persist across Heroku restart",
  );
} finally {
  mayaCookie = await login("maya@ajaia.demo");
  await fetch(`${baseUrl}/api/documents/${doc.id}`, {
    method: "DELETE",
    headers: { Cookie: mayaCookie },
  });
}

console.log("live persistence verification passed");
