import { sql } from "drizzle-orm";
import type { Database } from "./index";
import { hashPassword } from "./password";
import { documentShares, documents, users } from "./schema";

const demoUsers = [
  {
    id: "usr_maya",
    email: "maya@ajaia.demo",
    name: "Maya Chen",
    roleTitle: "Product Lead",
    avatarColor: "#6d5ce7",
  },
  {
    id: "usr_alex",
    email: "alex@ajaia.demo",
    name: "Alex Rivera",
    roleTitle: "Staff Engineer",
    avatarColor: "#0f9f8f",
  },
  {
    id: "usr_sam",
    email: "sam@ajaia.demo",
    name: "Sam Patel",
    roleTitle: "Product Designer",
    avatarColor: "#e27b42",
  },
];

export async function seedDatabase(db: Database): Promise<void> {
  const passwordHash = await hashPassword("demo1234");
  for (const user of demoUsers) {
    await db
      .insert(users)
      .values({ ...user, passwordHash })
      .onConflictDoNothing();
  }

  await db
    .insert(documents)
    .values([
      {
        id: "doc_q3_launch",
        title: "Q3 Launch Brief",
        contentHtml:
          "<h1>Q3 Launch Brief</h1><p>Our clearest path to a launch customers remember.</p><h2>Objectives</h2><ul><li>Align the team around one story</li><li>Ship a reliable, focused experience</li></ul><blockquote><p>Make every interaction feel intentional.</p></blockquote>",
        contentPreview:
          "Q3 Launch Brief Our clearest path to a launch customers remember. Objectives Align the team around one story Ship a reliable, focused experience Make every interaction feel intentional.",
        ownerId: "usr_maya",
      },
      {
        id: "doc_hiring_notes",
        title: "Private Hiring Notes",
        contentHtml:
          "<h1>Private Hiring Notes</h1><p>Confidential interview observations and follow-ups.</p>",
        contentPreview: "Private Hiring Notes Confidential interview observations and follow-ups.",
        ownerId: "usr_maya",
      },
      {
        id: "doc_api_architecture",
        title: "API Architecture Spec",
        contentHtml:
          "<h1>API Architecture Spec</h1><p>A small, explicit API with clear trust boundaries.</p><h2>Principles</h2><ol><li>Validate every input</li><li>Enforce permissions on the server</li><li>Keep responses predictable</li></ol>",
        contentPreview:
          "API Architecture Spec A small, explicit API with clear trust boundaries. Principles Validate every input Enforce permissions on the server Keep responses predictable",
        ownerId: "usr_alex",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(documentShares)
    .values([
      {
        id: "share_q3_alex",
        documentId: "doc_q3_launch",
        userId: "usr_alex",
        permission: "editor",
      },
      {
        id: "share_api_maya",
        documentId: "doc_api_architecture",
        userId: "usr_maya",
        permission: "viewer",
      },
    ])
    .onConflictDoNothing();

  await db.execute(sql`SELECT 1`);
}
