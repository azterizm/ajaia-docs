import type { Express } from "express";
import JSZip from "jszip";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseContext } from "../db";
import { login, type TestAgent, testContext } from "./helpers";

let app: Express;
let database: DatabaseContext;
let maya: TestAgent;

beforeAll(async () => {
  const context = await testContext();
  app = context.app;
  database = context.database;
  maya = request.agent(app);
  await login(maya);
});
afterAll(() => database.close());

async function docxFixture(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    "word/document.xml",
    '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Imported heading</w:t></w:r></w:p><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Editable body</w:t></w:r></w:p></w:body></w:document>',
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("file imports", () => {
  it("imports plain text as escaped editable paragraphs", async () => {
    const response = await maya
      .post("/api/documents/import")
      .attach(
        "file",
        Buffer.from(["First line", "second line", "", "<script>alert(1)</script>"].join("\n")),
        { filename: "meeting-notes.txt", contentType: "text/plain" },
      )
      .expect(201);
    expect(response.body.data.title).toBe("meeting-notes");
    expect(response.body.data.contentHtml).toContain("First line<br />second line");
    expect(response.body.data.contentHtml).toContain("&lt;script&gt;");
    expect(response.body.data.contentHtml).not.toContain("<script>");
  });
  it("imports Markdown with rich formatting and sanitization", async () => {
    const response = await maya
      .post("/api/documents/import")
      .attach(
        "file",
        Buffer.from(
          [
            "# Roadmap",
            "",
            "**Bold** and *italic*",
            "",
            "- One",
            "- Two",
            "",
            "<script>alert(1)</script>",
          ].join("\n"),
        ),
        { filename: "Roadmap.md", contentType: "text/markdown" },
      )
      .expect(201);
    expect(response.body.data.contentHtml).toContain("<h1>Roadmap</h1>");
    expect(response.body.data.contentHtml).toContain("<strong>Bold</strong>");
    expect(response.body.data.contentHtml).toContain("<ul>");
    expect(response.body.data.contentHtml).not.toContain("<script>");
  });
  it("imports a real DOCX archive as formatted HTML", async () => {
    const response = await maya
      .post("/api/documents/import")
      .attach("file", await docxFixture(), {
        filename: "Architecture.docx",
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
      .expect(201);
    expect(response.body.data.title).toBe("Architecture");
    expect(response.body.data.contentHtml).toContain("<h1>Imported heading</h1>");
    expect(response.body.data.contentHtml).toContain("<strong>Editable body</strong>");
  });
  it("rejects unsupported, mismatched, empty, corrupt, and oversized files", async () => {
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.from("pdf"), { filename: "bad.pdf", contentType: "application/pdf" })
      .expect(400);
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.from("plain"), {
        filename: "wrong.txt",
        contentType: "application/pdf",
      })
      .expect(400);
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.alloc(0), { filename: "empty.txt", contentType: "text/plain" })
      .expect(400);
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.from("   \n"), { filename: "blank.md", contentType: "text/markdown" })
      .expect(400);
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.from("not a zip"), {
        filename: "broken.docx",
        contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      })
      .expect(400);
    await maya
      .post("/api/documents/import")
      .attach("file", Buffer.alloc(2 * 1024 * 1024 + 1, 65), {
        filename: "large.txt",
        contentType: "text/plain",
      })
      .expect(413);
  });
  it("requires the multipart file field", async () => {
    await maya.post("/api/documents/import").expect(400);
  });
});
