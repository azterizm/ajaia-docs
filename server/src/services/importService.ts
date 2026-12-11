import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import { AppError } from "../middleware";
import { cleanDocumentHtml } from "./sanitize";

const mimeTypes: Record<string, string[]> = {
  ".txt": ["text/plain"],
  ".md": ["text/markdown", "text/x-markdown", "text/plain"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

export const MAX_FILE_SIZE = 2 * 1024 * 1024;

export function validateFileMetadata(
  file: Pick<Express.Multer.File, "originalname" | "mimetype" | "size">,
) {
  const extension = path.extname(file.originalname).toLowerCase();
  if (!Object.hasOwn(mimeTypes, extension)) {
    throw new AppError(400, "UNSUPPORTED_FILE", "Choose a .txt, .md, or .docx file.");
  }
  if (!mimeTypes[extension].includes(file.mimetype)) {
    throw new AppError(
      400,
      "INVALID_MIME_TYPE",
      `The file contents do not match the ${extension} format.`,
    );
  }
  if (file.size === 0)
    throw new AppError(400, "EMPTY_FILE", "This file is empty. Choose a file with content.");
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ??
      character,
  );
}

export async function parseImport(file: Express.Multer.File) {
  validateFileMetadata(file);
  const extension = path.extname(file.originalname).toLowerCase();
  let html: string;
  try {
    if (extension === ".txt") {
      const paragraphs = file.buffer
        .toString("utf8")
        .replace(/\r\n?/g, "\n")
        .split(/\n{2,}/);
      html = paragraphs
        .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
        .join("");
    } else if (extension === ".md") {
      html = await marked.parse(file.buffer.toString("utf8"), { gfm: true, async: false });
    } else {
      const result = await mammoth.convertToHtml({ buffer: file.buffer });
      html = result.value;
    }
  } catch {
    throw new AppError(
      400,
      "CORRUPT_FILE",
      "This file could not be read. Check that it is a valid document.",
    );
  }
  if (!file.buffer.toString("utf8").trim() && extension !== ".docx") {
    throw new AppError(400, "EMPTY_FILE", "This file has no readable content.");
  }
  const title =
    path
      .basename(file.originalname, extension)
      .replace(/\p{Cc}/gu, "")
      .trim()
      .slice(0, 200) || "Imported Document";
  return { title, contentHtml: cleanDocumentHtml(html) };
}
