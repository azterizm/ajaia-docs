import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../db";
import { type AccessRole, documentShares, documents, type PublicUser, users } from "../db/schema";
import { AppError } from "../middleware";
import { cleanDocumentHtml, documentPreview } from "./sanitize";

export function publicUser(user: typeof users.$inferSelect): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    roleTitle: user.roleTitle,
    avatarColor: user.avatarColor,
  };
}

export async function getDocumentAccess(db: Database, documentId: string, userId: string) {
  const [document] = await db.select().from(documents).where(eq(documents.id, documentId)).limit(1);
  if (!document) throw new AppError(404, "DOCUMENT_NOT_FOUND", "Document not found.");
  if (document.ownerId === userId) return { document, accessRole: "owner" as AccessRole };
  const [share] = await db
    .select()
    .from(documentShares)
    .where(and(eq(documentShares.documentId, documentId), eq(documentShares.userId, userId)))
    .limit(1);
  if (!share) throw new AppError(403, "ACCESS_DENIED", "You do not have access to this document.");
  return { document, accessRole: share.permission };
}

export async function requireOwner(db: Database, documentId: string, userId: string) {
  const access = await getDocumentAccess(db, documentId, userId);
  if (access.accessRole !== "owner")
    throw new AppError(403, "OWNER_ONLY", "Only the document owner can do that.");
  return access.document;
}

export async function requireEditor(db: Database, documentId: string, userId: string) {
  const access = await getDocumentAccess(db, documentId, userId);
  if (access.accessRole === "viewer")
    throw new AppError(403, "VIEW_ONLY", "You have view-only access to this document.");
  return access;
}

async function shareCounts(db: Database) {
  const shares = await db.select().from(documentShares);
  return new Map(
    shares.map((share) => [
      share.documentId,
      shares.filter((item) => item.documentId === share.documentId).length,
    ]),
  );
}

export async function listDocuments(db: Database, userId: string, query = "") {
  const [ownedRows, sharedRows, owners, counts] = await Promise.all([
    db
      .select()
      .from(documents)
      .where(eq(documents.ownerId, userId))
      .orderBy(desc(documents.updatedAt)),
    db
      .select({ document: documents, permission: documentShares.permission })
      .from(documentShares)
      .innerJoin(documents, eq(documentShares.documentId, documents.id))
      .where(eq(documentShares.userId, userId))
      .orderBy(desc(documents.updatedAt)),
    db.select().from(users),
    shareCounts(db),
  ]);
  const ownerMap = new Map(owners.map((owner) => [owner.id, publicUser(owner)]));
  const toListItem = (document: typeof documents.$inferSelect, accessRole: AccessRole) => ({
    id: document.id,
    title: document.title,
    contentPreview: document.contentPreview,
    owner: ownerMap.get(document.ownerId),
    accessRole,
    permission: accessRole === "owner" ? null : accessRole === "editor" ? "Can edit" : "View only",
    shareCount: counts.get(document.id) ?? 0,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
  const normalized = query.trim().toLowerCase();
  const matches = (document: typeof documents.$inferSelect) =>
    !normalized ||
    `${document.title} ${document.contentPreview}`.toLowerCase().includes(normalized);
  return {
    owned: ownedRows.filter(matches).map((document) => toListItem(document, "owner")),
    sharedWithMe: sharedRows
      .filter(({ document }) => matches(document))
      .map(({ document, permission }) => toListItem(document, permission)),
  };
}

export async function getDocumentDetails(db: Database, documentId: string, userId: string) {
  const { document, accessRole } = await getDocumentAccess(db, documentId, userId);
  const [owner] = await db.select().from(users).where(eq(users.id, document.ownerId)).limit(1);
  const shares =
    accessRole === "owner"
      ? await db
          .select({
            userId: users.id,
            email: users.email,
            name: users.name,
            avatarColor: users.avatarColor,
            permission: documentShares.permission,
          })
          .from(documentShares)
          .innerJoin(users, eq(documentShares.userId, users.id))
          .where(eq(documentShares.documentId, documentId))
      : [];
  return { ...document, accessRole, owner: publicUser(owner), shares };
}

export async function createDocument(
  db: Database,
  ownerId: string,
  title = "Untitled Document",
  contentHtml = "<p></p>",
) {
  const cleanHtml = cleanDocumentHtml(contentHtml);
  const [document] = await db
    .insert(documents)
    .values({
      id: randomUUID(),
      ownerId,
      title,
      contentHtml: cleanHtml,
      contentPreview: documentPreview(cleanHtml),
    })
    .returning();
  return getDocumentDetails(db, document.id, ownerId);
}

export async function updateDocument(
  db: Database,
  documentId: string,
  userId: string,
  input: { title?: string; contentHtml?: string },
) {
  await requireEditor(db, documentId, userId);
  const contentHtml =
    input.contentHtml === undefined ? undefined : cleanDocumentHtml(input.contentHtml);
  const [document] = await db
    .update(documents)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(contentHtml !== undefined
        ? { contentHtml, contentPreview: documentPreview(contentHtml) }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(documents.id, documentId))
    .returning();
  return getDocumentDetails(db, document.id, userId);
}

export async function deleteDocument(db: Database, documentId: string, userId: string) {
  await requireOwner(db, documentId, userId);
  await db.delete(documents).where(eq(documents.id, documentId));
}
