import { createApp } from "./app";
import { createDatabase } from "./db";

const port = Number(process.env.PORT ?? 3100);
const context = await createDatabase({
  databaseUrl: process.env.DATABASE_URL || undefined,
  dataDir: process.env.PGLITE_DATA_DIR || undefined,
});
const app = createApp(context.db);
const server = app.listen(port, () => {
  console.log(`Ajaia Docs API ready at http://localhost:${port} (${context.storage})`);
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close(async () => {
    await context.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
