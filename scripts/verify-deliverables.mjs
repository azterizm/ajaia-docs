import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const required = [
  "README.md",
  "docs/ARCHITECTURE.md",
  "docs/AI_WORKFLOW.md",
  "SUBMISSION.md",
  "WALKTHROUGH_VIDEO.txt",
  "Procfile",
  "docker-compose.yml",
  ".env.example",
];
const contents = await Promise.all(required.map((path) => readFile(path, "utf8")));
for (const [index, content] of contents.entries()) {
  const minimumLength = index < 5 ? 80 : 1;
  assert(content.trim().length >= minimumLength, `${required[index]} is incomplete`);
}
assert(contents[0].includes("npm install"));
assert(contents[0].includes("npm run dev"));
assert(contents[0].includes("demo1234"));
assert(contents[1].includes("Out of scope"));
assert(contents[2].includes("Rejected"));
assert(contents[3].includes("pending"));
const herokuUrl = /https:\/\/[a-z0-9-]+\.herokuapp\.com/i;
assert(
  herokuUrl.test("https://positive-control.herokuapp.com"),
  "URL detector positive control failed",
);
assert(
  !contents.some((content) => herokuUrl.test(content)),
  "Documentation must not fabricate a deployment URL",
);
console.log("deliverables verification passed");
