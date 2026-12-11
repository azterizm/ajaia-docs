import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const dataDir = await mkdtemp(path.join(os.tmpdir(), "ajaia-local-gate-"));
const port = await new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    const value = typeof address === "object" && address ? address.port : 0;
    server.close(() => resolve(value));
  });
});
const base = "http://127.0.0.1:" + port;
let child;
let logs = "";

async function start() {
  child = spawn(process.execPath, ["--import", "tsx", "server/src/index.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      PGLITE_DATA_DIR: dataDir,
      DATABASE_URL: "",
      NODE_ENV: "development",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => {
    logs += chunk;
  });
  child.stderr.on("data", (chunk) => {
    logs += chunk;
  });
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (child.exitCode !== null) throw new Error("Local server exited early: " + logs);
    try {
      const response = await fetch(base + "/api/health");
      if (response.ok) return;
    } catch {
      /* Server is still starting. */
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Local server did not become healthy: " + logs);
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  await Promise.race([
    exited,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Server shutdown timed out")), 7000),
    ),
  ]);
}
async function login() {
  const response = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "maya@ajaia.demo", password: "demo1234" }),
  });
  assert.equal(response.status, 200, "Seeded login must succeed");
  return response.headers.get("set-cookie").split(";")[0];
}

try {
  await start();
  const users = await fetch(base + "/api/auth/users").then((response) => response.json());
  assert.equal(users.data.length, 3);
  let cookie = await login();
  const created = await fetch(base + "/api/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ title: "Restart persistence check" }),
  });
  assert.equal(created.status, 201);
  await stop();
  await start();
  cookie = await login();
  const documents = await fetch(base + "/api/documents", { headers: { Cookie: cookie } }).then(
    (response) => response.json(),
  );
  assert(documents.data.owned.some((document) => document.title === "Restart persistence check"));
  await stop();
  console.log("local startup verification passed");
} finally {
  await stop();
  await rm(dataDir, { recursive: true, force: true });
}
