import { createHmac, timingSafeEqual } from "node:crypto";
import { parse, serialize } from "cookie";
import { eq } from "drizzle-orm";
import type { RequestHandler } from "express";
import type { Database } from "../db";
import { type PublicUser, users } from "../db/schema";
import { AppError, asyncHandler } from "./index";

const COOKIE_NAME = "ajaia_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export function sessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production");
  }
  return "ajaia-local-development-secret-not-for-production";
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createSessionCookie(userId: string, secure: boolean): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, expires: Date.now() + MAX_AGE_SECONDS * 1000 }),
  ).toString("base64url");
  return serialize(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(secure: boolean): string {
  return serialize(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}

function readSessionUserId(cookieHeader: string | undefined): string | null {
  const token = cookieHeader ? parse(cookieHeader)[COOKIE_NAME] : undefined;
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = sign(payload);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  )
    return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      userId?: string;
      expires?: number;
    };
    if (!session.userId || !session.expires || session.expires < Date.now()) return null;
    return session.userId;
  } catch {
    return null;
  }
}

export function requireAuth(db: Database): RequestHandler {
  return asyncHandler(async (req, res, next) => {
    const userId = readSessionUserId(req.headers.cookie);
    if (!userId) throw new AppError(401, "UNAUTHENTICATED", "Sign in to continue.");
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "Your session is no longer valid.");
    const publicUser: PublicUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      roleTitle: user.roleTitle,
      avatarColor: user.avatarColor,
    };
    res.locals.user = publicUser;
    next();
  });
}
