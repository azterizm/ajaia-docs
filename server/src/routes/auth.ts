import { eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import type { Database } from "../db";
import { verifyPassword } from "../db/password";
import { users } from "../db/schema";
import { AppError, asyncHandler } from "../middleware";
import { clearSessionCookie, createSessionCookie, requireAuth } from "../middleware/auth";
import { publicUser } from "../services/documentService";

const loginSchema = z.object({
  email: z.string().email().max(320),
  password: z.string().min(1).max(200),
});
const switchSchema = z.object({ userId: z.string().min(1).max(100) });

export function authRoutes(db: Database): Router {
  const router = Router();

  router.get(
    "/users",
    asyncHandler(async (_req, res) => {
      const rows = await db.select().from(users).orderBy(users.name);
      res.json({ data: rows.map(publicUser) });
    }),
  );

  router.get("/me", requireAuth(db), (_req, res) => {
    res.json({ data: res.locals.user });
  });

  router.post(
    "/login",
    asyncHandler(async (req, res) => {
      const result = loginSchema.safeParse(req.body);
      if (!result.success)
        throw new AppError(
          400,
          "INVALID_LOGIN",
          "Enter a valid email and password.",
          result.error.flatten(),
        );
      const email = result.data.email.toLowerCase();
      const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (!user || !(await verifyPassword(result.data.password, user.passwordHash))) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
      }
      res.setHeader("Set-Cookie", createSessionCookie(user.id, req.secure));
      res.json({ data: publicUser(user) });
    }),
  );

  router.post(
    "/switch",
    asyncHandler(async (req, res) => {
      if (process.env.ENABLE_DEMO_SWITCH === "false")
        throw new AppError(403, "SWITCH_DISABLED", "Demo account switching is disabled.");
      const result = switchSchema.safeParse(req.body);
      if (!result.success)
        throw new AppError(400, "VALIDATION_ERROR", "Choose a valid demo account.");
      const [user] = await db.select().from(users).where(eq(users.id, result.data.userId)).limit(1);
      if (!user) throw new AppError(404, "USER_NOT_FOUND", "Demo account not found.");
      res.setHeader("Set-Cookie", createSessionCookie(user.id, req.secure));
      res.json({ data: publicUser(user) });
    }),
  );

  router.post("/logout", (req, res) => {
    res.setHeader("Set-Cookie", clearSessionCookie(req.secure));
    res.status(204).end();
  });

  return router;
}
