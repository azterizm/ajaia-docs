import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "../db";
import { documentShares, documents, type Permission, users } from "../db/schema";
import { AppError } from "../middleware";
import { requireOwner } from "./documentService";

export async function listShares(db: Database, documentId: string, ownerId: string) {
  await requireOwner(db, documentId, ownerId);
  return db
    .select({
      userId: users.id,
      email: users.email,
      name: users.name,
      avatarColor: users.avatarColor,
      permission: documentShares.permission,
    })
    .from(documentShares)
    .innerJoin(users, eq(documentShares.userId, users.id))
    .where(eq(documentShares.documentId, documentId));
}

export async function upsertShare(
  db: Database,
  documentId: string,
  ownerId: string,
  email: string,
  permission: Permission,
) {
  await requireOwner(db, documentId, ownerId);
  const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "No teammate uses that email address.");
  if (user.id === ownerId) throw new AppError(400, "SELF_SHARE", "You already own this document.");
  await db
    .insert(documentShares)
    .values({ id: randomUUID(), documentId, userId: user.id, permission })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { permission },
    });
  await db.update(documents).set({ updatedAt: new Date() }).where(eq(documents.id, documentId));
  return listShares(db, documentId, ownerId);
}

export async function updateShare(
  db: Database,
  documentId: string,
  ownerId: string,
  userId: string,
  permission: Permission,
) {
  await requireOwner(db, documentId, ownerId);
  const [updated] = await db
    .update(documentShares)
    .set({ permission })
    .where(and(eq(documentShares.documentId, documentId), eq(documentShares.userId, userId)))
    .returning();
  if (!updated)
    throw new AppError(404, "SHARE_NOT_FOUND", "This collaborator does not have access.");
  return listShares(db, documentId, ownerId);
}

export async function revokeShare(
  db: Database,
  documentId: string,
  ownerId: string,
  userId: string,
) {
  await requireOwner(db, documentId, ownerId);
  const [removed] = await db
    .delete(documentShares)
    .where(and(eq(documentShares.documentId, documentId), eq(documentShares.userId, userId)))
    .returning();
  if (!removed)
    throw new AppError(404, "SHARE_NOT_FOUND", "This collaborator does not have access.");
}
