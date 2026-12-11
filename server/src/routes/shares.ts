import { Router } from "express";
import { z } from "zod";
import type { Database } from "../db";
import { AppError, asyncHandler } from "../middleware";
import { requireAuth } from "../middleware/auth";
import { listShares, revokeShare, updateShare, upsertShare } from "../services/shareService";

const emailSchema = z
  .object({ email: z.string().email().max(320), permission: z.enum(["viewer", "editor"]) })
  .strict();
const permissionSchema = z.object({ permission: z.enum(["viewer", "editor"]) }).strict();

export function shareRoutes(db: Database): Router {
  const router = Router({ mergeParams: true });
  router.use(requireAuth(db));

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      res.json({ data: await listShares(db, String(req.params.id), res.locals.user.id) });
    }),
  );

  router.post(
    "/",
    asyncHandler(async (req, res) => {
      const result = emailSchema.safeParse(req.body);
      if (!result.success)
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Enter a teammate email and valid permission.",
          result.error.flatten(),
        );
      const shares = await upsertShare(
        db,
        String(req.params.id),
        res.locals.user.id,
        result.data.email,
        result.data.permission,
      );
      res.status(201).json({ data: shares });
    }),
  );

  router.patch(
    "/:userId",
    asyncHandler(async (req, res) => {
      const result = permissionSchema.safeParse(req.body);
      if (!result.success)
        throw new AppError(400, "VALIDATION_ERROR", "Choose Can edit or Can view.");
      res.json({
        data: await updateShare(
          db,
          String(req.params.id),
          res.locals.user.id,
          String(req.params.userId),
          result.data.permission,
        ),
      });
    }),
  );

  router.delete(
    "/:userId",
    asyncHandler(async (req, res) => {
      await revokeShare(db, String(req.params.id), res.locals.user.id, String(req.params.userId));
      res.status(204).end();
    }),
  );

  return router;
}
