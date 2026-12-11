import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

for (const path of ["client/dist/index.html", "dist/server/index.js"]) {
  const file = await stat(path);
  assert(file.size > 500, path + " must be a non-empty build artifact");
}
const html = await readFile("client/dist/index.html", "utf8");
assert(html.includes('<div id="root"></div>'));
assert(html.includes("Ajaia Docs"));
console.log("production verification passed");
