import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import pg from "pg";
import * as schema from "./schema";
import { seedDatabase } from "./seed";

export type Database = NodePgDatabase<typeof schema>;

export interface DatabaseContext {
  db: Database;
  close: () => Promise<void>;
  storage: "pglite" | "postgres";
}

interface DatabaseOptions {
  databaseUrl?: string;
  memory?: boolean;
  dataDir?: string;
  seed?: boolean;
}

export async function createDatabase(options: DatabaseOptions = {}): Promise<DatabaseContext> {
  let db: Database;
  let close: () => Promise<void>;
  let storage: DatabaseContext["storage"];

  if (options.databaseUrl) {
    const pool = new pg.Pool({
      connectionString: options.databaseUrl,
      max: 5,
      ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : undefined,
    });
    db = drizzlePg(pool, { schema });
    close = () => pool.end();
    storage = "postgres";
  } else {
    const dataDir = options.memory ? undefined : path.resolve(options.dataDir ?? "./data/pgdata");
    if (dataDir) await mkdir(path.dirname(dataDir), { recursive: true });
    const client = new PGlite(dataDir);
    await client.waitReady;
    db = drizzlePglite(client, { schema }) as unknown as Database;
    close = () => client.close();
    storage = "pglite";
  }

  await db.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      avatar_color TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'Untitled Document',
      content_html TEXT NOT NULL DEFAULT '<p></p>',
      content_preview TEXT NOT NULL DEFAULT '',
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS document_shares (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(document_id, user_id)
    )
  `);

  if (options.seed !== false) await seedDatabase(db);
  return { db, close, storage };
}
