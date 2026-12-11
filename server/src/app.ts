import path from "node:path";
import { sql } from "drizzle-orm";
import express, { type Express } from "express";
import type { Database } from "./db";
import { errorHandler, notFound } from "./middleware";
import { authRoutes } from "./routes/auth";
import { documentRoutes } from "./routes/documents";
import { shareRoutes } from "./routes/shares";

export function createApp(db: Database): Express {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "3mb" }));

  app.get("/api/health", async (_req, res, next) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({ data: { status: "ok", database: "ready" } });
    } catch (error) {
      next(error);
    }
  });
  app.use("/api/auth", authRoutes(db));
  app.use("/api/documents/:id/shares", shareRoutes(db));
  app.use("/api/documents", documentRoutes(db));
  app.use("/api", notFound);

  if (process.env.NODE_ENV === "production") {
    const clientDist = path.resolve("client/dist");
    app.use(express.static(clientDist, { maxAge: "1h", index: false }));
    app.get("*", (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
  }

  app.use(errorHandler);
  return app;
}
