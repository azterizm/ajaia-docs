import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const isLive = process.argv.includes("--live");
const liveOrigin = "https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com";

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
  const minimumLength = index < 4 ? 80 : 1;
  assert(content.trim().length >= minimumLength, `${required[index]} is incomplete`);
}
assert(contents[0].includes("npm install"));
assert(contents[0].includes("npm run dev"));
assert(contents[0].includes("demo1234"));
assert(contents[1].includes("Out of scope"));
assert(contents[2].includes("Rejected"));

const screenshots = [
  "docs/screenshots/01-workspace.png",
  "docs/screenshots/02-rich-text-editor.png",
  "docs/screenshots/03-share-modal.png",
  "docs/screenshots/04-viewer-read-only.png",
  "docs/screenshots/05-import-flow.png",
];
for (const shot of screenshots) {
  const info = await stat(shot);
  assert(info.size > 10_000, `${shot} must be a non-empty screenshot`);
}

if (isLive) {
  assert(contents[0].includes(liveOrigin), "README.md must list live Heroku URL");
  assert(contents[1].includes(liveOrigin), "docs/ARCHITECTURE.md must list live Heroku URL");
  assert(contents[3].includes(liveOrigin), "SUBMISSION.md must list live Heroku URL");
  assert(!contents[3].includes("pending local acceptance"), "SUBMISSION.md status is stale");
  const videoText = contents[4].trim();
  const hasRealVideoUrl = /^https:\/\/(www\.)?loom\.com\/share\/[a-z0-9]+/i.test(videoText);
  const isHonestPending = videoText.startsWith("PENDING");
  assert(
    hasRealVideoUrl || isHonestPending,
    "WALKTHROUGH_VIDEO.txt must either be PENDING or contain a real Loom share URL",
  );
  assert(
    !contents.some((content) => /github\.com\/example|your-app\.herokuapp\.com/i.test(content)),
    "Documentation must not contain placeholder repository or app URLs",
  );
} else {
  const herokuUrl = /https:\/\/[a-z0-9-]+\.herokuapp\.com/i;
  assert(
    herokuUrl.test("https://positive-control.herokuapp.com"),
    "URL detector positive control failed",
  );
}

console.log("deliverables verification passed");
