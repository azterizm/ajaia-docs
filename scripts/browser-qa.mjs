import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";

const baseUrl = process.env.QA_URL ?? "http://127.0.0.1:5173";
const executablePath =
  process.env.CHROME_PATH ?? "/Applications/Chromium.app/Contents/MacOS/Chromium";
const screenshots = path.resolve("docs/screenshots");
const fixtureDir = await mkdtemp(path.join(os.tmpdir(), "ajaia-browser-qa-"));
await mkdir(screenshots, { recursive: true });

// Keep repeated QA runs isolated from earlier generated documents.
const fixturesByAccount = [
  ["maya@ajaia.demo", ["Browser QA Guide", "browser-sample", "Pending switch save"]],
  ["alex@ajaia.demo", ["Alex title regression"]],
];
for (const [email, titles] of fixturesByAccount) {
  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "demo1234" }),
  });
  assert.equal(loginResponse.status, 200, "QA requires a running local server");
  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];
  const existing = await fetch(`${baseUrl}/api/documents`, { headers: { Cookie: cookie } }).then(
    (response) => response.json(),
  );
  for (const document of existing.data.owned.filter((item) => titles.includes(item.title))) {
    await fetch(`${baseUrl}/api/documents/${document.id}`, {
      method: "DELETE",
      headers: { Cookie: cookie },
    });
  }
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox"],
});
const page = await browser.newPage();
page.setDefaultTimeout(15000);
await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
const consoleErrors = [];
const forbiddenPatches = [];
page.on("response", (response) => {
  if (response.request().method() === "PATCH" && response.status() === 403) {
    forbiddenPatches.push(response.url());
  }
});
page.on("console", (message) => {
  if (
    message.type() === "error" &&
    !/\b(401|403) \((Unauthorized|Forbidden)?\)/.test(message.text())
  ) {
    consoleErrors.push(message.text());
  }
});
page.on("pageerror", (error) => consoleErrors.push(error.message));

async function waitText(text) {
  await page.waitForFunction((value) => document.body.textContent.includes(value), {}, text);
}

async function clickText(selector, text) {
  await page.waitForFunction(
    ({ selector: selectorValue, text: textValue }) =>
      [...document.querySelectorAll(selectorValue)].some((candidate) =>
        candidate.textContent?.includes(textValue),
      ),
    {},
    { selector, text },
  );
  await page.evaluate(
    ({ selector: selectorValue, text: textValue }) => {
      const element = [...document.querySelectorAll(selectorValue)].find((candidate) =>
        candidate.textContent?.includes(textValue),
      );
      if (!element) throw new Error(`Missing ${selectorValue} containing ${textValue}`);
      element.click();
    },
    { selector, text },
  );
}

async function openDocument(title) {
  await clickText(".sidebar-document", title);
  await page.waitForFunction(
    (value) => document.querySelector("#document-title")?.value === value,
    {},
    title,
  );
}

async function switchAccount(name) {
  await page.click(".account-button");
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/documents?q=") &&
        response.request().method() === "GET" &&
        response.status() === 200,
    ),
    clickText(".account-menu > button", name),
  ]);
  await waitText(`Good to see you, ${name.split(" ")[0]}.`);
}

async function waitSaved() {
  await page.waitForFunction(() => document.querySelector(".save-status.saved"));
}

async function deleteCurrentDocument() {
  await page.click('[aria-label="Delete document"]');
  await page.waitForSelector("dialog.confirm-modal[open]", { visible: true });
  await clickText("dialog[open] .modal-actions button", "Delete document");
  await page.waitForSelector(".home-view", { visible: true });
}

try {
  await writeFile(path.join(fixtureDir, "invalid.png"), "not an image");
  await writeFile(
    path.join(fixtureDir, "browser-sample.md"),
    "# Imported QA Document\n\n**Formatted Markdown** with an editable list.\n\n- Alpha\n- Beta\n",
  );

  // Login and seeded workspace.
  await page.goto(baseUrl, { waitUntil: "networkidle0" });
  await waitText("Step into your workspace");
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/documents?q=") &&
        response.request().method() === "GET" &&
        response.status() === 200,
    ),
    clickText(".demo-user", "Maya Chen"),
  ]);
  await waitText("Good to see you, Maya.");
  await page.waitForSelector(".document-card", { visible: true });
  await page.screenshot({ path: path.join(screenshots, "01-workspace.png"), fullPage: true });

  // Create, format, rename, and persist a rich-text document.
  await clickText(".sidebar-actions button", "New document");
  await page.waitForSelector("#document-title");
  await page.$eval("#document-title", (element) => {
    element.focus();
    element.select();
  });
  await page.keyboard.type("Browser QA Guide");
  await page.select(".block-select select", "1");
  await page.click(".editor-content");
  await page.keyboard.type("Browser QA Guide");
  await page.keyboard.press("Enter");
  await page.select(".block-select select", "0");
  await page.keyboard.type("Autosave keeps every keystroke.");
  await page.keyboard.down("Shift");
  await page.keyboard.press("Home");
  await page.keyboard.up("Shift");
  await page.click('[aria-label="Bold (⌘B)"]');
  await page.click('[aria-label="Italic (⌘I)"]');
  await page.click('[aria-label="Underline (⌘U)"]');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.click('[aria-label="Bulleted list"]');
  await page.keyboard.type("First bullet");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second bullet");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.click('[aria-label="Numbered list"]');
  await page.keyboard.type("First step");
  await waitSaved();
  const editorHtml = await page.$eval(".editor-content", (element) => element.innerHTML);
  for (const tag of ["<h1>", "<strong>", "<em>", "<u>", "<ul>", "<ol>"]) {
    assert(editorHtml.includes(tag), `Editor must contain ${tag}; received ${editorHtml}`);
  }
  await page.screenshot({
    path: path.join(screenshots, "02-rich-text-editor.png"),
    fullPage: true,
  });
  await page.reload({ waitUntil: "networkidle0" });
  await page.waitForSelector(".editor-content");
  const persistedHtml = await page.$eval(".editor-content", (element) => element.innerHTML);
  assert(persistedHtml.includes("Autosave keeps every keystroke."));
  assert(persistedHtml.includes("<ol>"));
  assert.equal(await page.$eval("#document-title", (element) => element.value), "Browser QA Guide");

  // Type and immediately navigate away to exercise the document-scoped disposal flush.
  await page.click(".editor-content");
  await page.keyboard.press("End");
  await page.keyboard.type(" Navigation-safe edit.");
  await clickText(".sidebar-document", "Private Hiring Notes");
  await page.waitForFunction(
    () => document.querySelector("#document-title")?.value === "Private Hiring Notes",
  );
  await new Promise((resolve) => setTimeout(resolve, 900));
  await openDocument("Browser QA Guide");
  assert(
    (await page.$eval(".editor-content", (element) => element.textContent)).includes(
      "Navigation-safe edit.",
    ),
  );
  const browserDocumentId = page.url().split("/").pop();

  // Reject an unsupported file and import formatted Markdown.
  await clickText(".sidebar-actions button", "Import file");
  await page.waitForSelector("dialog.import-modal[open]", { visible: true });
  const fileInput = await page.$('dialog[open] input[type="file"]');
  await fileInput.uploadFile(path.join(fixtureDir, "invalid.png"));
  await waitText("Choose a .txt, .md, or .docx file.");
  await fileInput.uploadFile(path.join(fixtureDir, "browser-sample.md"));
  await waitText("browser-sample.md");
  await new Promise((resolve) => setTimeout(resolve, 250));
  await page.screenshot({ path: path.join(screenshots, "05-import-flow.png"), fullPage: true });
  await clickText("dialog[open] .modal-actions button", "Import document");
  await page.waitForFunction(
    () => document.querySelector("#document-title")?.value === "browser-sample",
  );
  assert(
    (await page.$eval(".editor-content", (element) => element.innerHTML)).includes(
      "<strong>Formatted Markdown</strong>",
    ),
  );

  // Grant viewer access and capture the owner sharing surface.
  await openDocument("Browser QA Guide");
  await page.click(".share-button");
  await page.waitForSelector("dialog.share-modal[open]", { visible: true });
  await clickText(".share-quick-picks button", "Sam");
  await clickText(".share-form button[type=submit]", "Share");
  await waitText("sam@ajaia.demo");
  await new Promise((resolve) => setTimeout(resolve, 250));
  await page.screenshot({ path: path.join(screenshots, "03-share-modal.png"), fullPage: true });
  await page.click("dialog[open] .modal-close");

  // Viewer UI and direct API writes are both read-only.
  await switchAccount("Sam Patel");
  await openDocument("Browser QA Guide");
  await waitText("View only");
  assert.equal(await page.$eval(".editor-content", (element) => element.contentEditable), "false");
  assert(!(await page.$(".editor-toolbar")));
  await page.screenshot({
    path: path.join(screenshots, "04-viewer-read-only.png"),
    fullPage: true,
  });
  const viewerPatchStatus = await page.evaluate(async (id) => {
    const response = await fetch(`/api/documents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Blocked viewer write" }),
    });
    return response.status;
  }, browserDocumentId);
  assert.equal(viewerPatchStatus, 403);

  // Upgrade to editor, save as Sam, and verify the edit as Maya.
  await switchAccount("Maya Chen");
  await openDocument("Browser QA Guide");
  await page.click(".share-button");
  await page.select("#permission-usr_sam", "editor");
  await page.waitForFunction(
    () => document.querySelector("#permission-usr_sam")?.value === "editor",
  );
  await page.click("dialog[open] .modal-close");
  await switchAccount("Sam Patel");
  await openDocument("Browser QA Guide");
  await page.waitForSelector(".editor-toolbar");
  await page.click(".editor-content");
  await page.keyboard.press("End");
  await page.keyboard.type(" Sam edited this.");
  await waitSaved();
  await switchAccount("Maya Chen");
  await openDocument("Browser QA Guide");
  assert(
    (await page.$eval(".editor-content", (element) => element.textContent)).includes(
      "Sam edited this.",
    ),
  );

  // Revoke access and verify both list removal and direct-route denial.
  await page.click(".share-button");
  await page.evaluate(() => {
    const row = [...document.querySelectorAll(".collaborator")].find((candidate) =>
      candidate.textContent?.includes("Sam Patel"),
    );
    const remove = [...row.querySelectorAll("button")].find(
      (button) => button.textContent === "Remove",
    );
    remove.click();
  });
  await page.waitForFunction(
    () =>
      ![...document.querySelectorAll(".collaborator")].some((row) =>
        row.textContent?.includes("Sam Patel"),
      ),
  );
  await page.click("dialog[open] .modal-close");
  await switchAccount("Sam Patel");
  const samDocuments = await page.$eval(".document-nav", (element) => element.textContent);
  assert(!samDocuments.includes("Browser QA Guide"));
  await page.goto(`${baseUrl}/docs/${browserDocumentId}`, { waitUntil: "networkidle0" });
  await waitText("Unable to open document");
  await waitText("You do not have access to this document.");

  // Return to Maya, delete both QA documents through the confirmation dialog, and test theme/mobile layout.
  await switchAccount("Maya Chen");
  await openDocument("Browser QA Guide");
  await deleteCurrentDocument();
  await openDocument("browser-sample");
  await deleteCurrentDocument();

  // Verify undo/redo in an isolated document so history grouping cannot affect the sharing fixture.
  await clickText(".sidebar-actions button", "New document");
  await page.waitForSelector(".editor-content", { visible: true });
  await page.click(".editor-content");
  await page.keyboard.type("Undo checkpoint");
  await page.click('[aria-label="Undo (⌘Z)"]');
  await page.waitForFunction(
    () => !document.querySelector(".editor-content")?.textContent?.includes("Undo checkpoint"),
  );
  await page.waitForFunction(() => !document.querySelector('[aria-label="Redo (⇧⌘Z)"]')?.disabled);
  await page.click('[aria-label="Redo (⇧⌘Z)"]');
  await waitText("Undo checkpoint");
  await waitSaved();
  await deleteCurrentDocument();

  // Flush a pending Maya edit before switching, then prove Alex can create and rename immediately.
  await clickText(".sidebar-actions button", "New document");
  await page.waitForSelector("#document-title", { visible: true });
  await page.$eval("#document-title", (element) => {
    element.focus();
    element.select();
  });
  await page.keyboard.type("Pending switch save");
  await switchAccount("Alex Rivera");
  await clickText(".sidebar-actions button", "New document");
  await page.waitForSelector("#document-title", { visible: true });
  await page.$eval("#document-title", (element) => {
    element.focus();
    element.select();
  });
  await page.keyboard.type("Alex title regression");
  await waitSaved();
  assert.equal(await page.$eval(".save-status", (element) => element.textContent), "Saved");
  await deleteCurrentDocument();
  await switchAccount("Maya Chen");
  await openDocument("Pending switch save");
  assert.equal(
    await page.$eval("#document-title", (element) => element.value),
    "Pending switch save",
  );
  await deleteCurrentDocument();
  assert.equal(
    forbiddenPatches.length,
    1,
    `Only the intentional viewer PATCH may return 403: ${forbiddenPatches.join(" | ")}`,
  );

  await page.click('[aria-label="Switch to dark theme"]');
  await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
  await page.click('[aria-label="Switch to light theme"]');
  await page.waitForFunction(() => !document.documentElement.classList.contains("dark"));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.waitForSelector(".mobile-home-bar", { visible: true });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.$eval('.mobile-home-bar [aria-label="Open navigation"]', (element) => element.click());
  await page.waitForSelector(".sidebar.mobile-open", { visible: true });
  await page.$eval(".mobile-close", (element) => element.click());
  assert.equal(consoleErrors.length, 0, `Browser console errors: ${consoleErrors.join(" | ")}`);
  console.log("browser verification passed");
} finally {
  await browser.close();
  await rm(fixtureDir, { recursive: true, force: true });
}
