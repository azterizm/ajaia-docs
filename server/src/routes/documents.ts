import { Router } from "express";
import { z } from "zod";
import type { Database } from "../db";
import { AppError, asyncHandler } from "../middleware";
import { requireAuth } from "../middleware/auth";
import { importUpload } from "../middleware/upload";
import {
  createDocument,
  deleteDocument,
  getDocumentDetails,
  listDocuments,
  updateDocument,
} from "../services/documentService";
import { parseImport } from "../services/importService";

const idSchema = z.string().min(1).max(100);
const createSchema = z.object({ title: z.string().trim().min(1).max(200).optional() }).strict();
const updateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    contentHtml: z.string().max(2_000_000).optional(),
  })
  .strict()
  .refine(
    (value) => value.title !== undefined || value.contentHtml !== undefined,
    "Nothing to update",
  );

export function documentRoutes(db: Database): Router {
  const router = Router();
  router.use(requireAuth(db));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const query = typeof req.query.q === "string" ? req.query.q.slice(0, 200) : "";
      res.json({ data: await listDocuments(db, res.locals.user.id, query) });
    }),
  );

  router.post(
    "/",
    asyncHandler(async (req, res) => {
      const result = createSchema.safeParse(req.body ?? {});
      if (!result.success)
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Document title must be between 1 and 200 characters.",
          result.error.flatten(),
        );
      res
        .status(201)
        .json({ data: await createDocument(db, res.locals.user.id, result.data.title) });
    }),
  );

  router.post(
    "/import",
    importUpload.single("file"),
    asyncHandler(async (req, res) => {
      if (!req.file)
        throw new AppError(400, "FILE_REQUIRED", "Choose a .txt, .md, or .docx file to import.");
      const { title, contentHtml } = await parseImport(req.file);
      res
        .status(201)
        .json({ data: await createDocument(db, res.locals.user.id, title, contentHtml) });
    }),
  );

  router.get(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      res.json({ data: await getDocumentDetails(db, id, res.locals.user.id) });
    }),
  );

  router.patch(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      const result = updateSchema.safeParse(req.body);
      if (!result.success)
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Check the document title and content.",
          result.error.flatten(),
        );
      res.json({ data: await updateDocument(db, id, res.locals.user.id, result.data) });
    }),
  );

  router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      await deleteDocument(db, id, res.locals.user.id);
      res.status(204).end();
    }),
  );

  return router;
}
