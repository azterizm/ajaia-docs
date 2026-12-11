# Architecture

## System shape

React 19, Vite, Tailwind CSS, and TipTap v2 run in the browser. Express 4 exposes same-origin JSON and multipart APIs. Drizzle uses one `pgTable` schema for users, documents, and sharing grants.

- **Production:** Node 22 serves the built SPA and API from one Heroku dyno. `pg.Pool` connects to Heroku Postgres with TLS and at most five connections.
- **Local development:** PGlite persists a real PostgreSQL-dialect database at `./data/pgdata`. Vite proxies API calls to Express.
- **Tests:** isolated in-memory PGlite instances exercise the actual Express application through Supertest.

The database initializer is idempotent. It creates three tables and seeds Maya, Alex, Sam, three starter documents, and two grants. Passwords use scrypt with random salts. Sessions are signed, expiring HMAC cookies with `HttpOnly` and `SameSite=Lax`; production cookies are secure behind Heroku's trusted proxy.

## Trust boundaries

Zod validates API bodies. Document access is resolved on every read and mutation. Editors can update content but cannot delete or manage grants. Only owners manage sharing. Revocation takes effect on the next request, including direct URLs.

Uploads use Multer memory storage with a 2 MB hard cap. Extension and MIME checks run before parsing. Marked handles Markdown, Mammoth handles DOCX, and a deterministic escaped converter handles text. Every imported or edited document passes through the same `sanitize-html` allowlist. The server derives previews from sanitized text.

## Autosave correctness

A document-scoped single-flight queue owns the latest title and HTML snapshot. New edits during a request set the dirty flag and trigger exactly one latest-snapshot follow-up. Failed requests remain dirty without a retry loop. Document navigation and `pagehide` flush against the original document ID; stale callbacks cannot target a newly opened document. Normal saves avoid `keepalive` payload limits, while disposal uses it for browser navigation.

## Priorities and tradeoffs

Depth went to editing, import, sharing, persistence, and testable access control instead of breadth. The dual database adapter removes local setup without weakening the production PostgreSQL requirement. Deterministic parsers avoid paid APIs, network failures, and nondeterministic document output.

## Out of scope

- Simultaneous CRDT editing, presence, and live cursors.
- Comments, suggestions, tables, embedded images, and version history.
- Anonymous public links, email delivery, folders, and organization ACL hierarchies.
- Arbitrary binary attachments, PDF/OCR import, batch import, Redis sessions, and object storage.

## Next 2–4 hours

1. Add Yjs awareness and document collaboration with a WebSocket server.
2. Add Markdown export and immutable document snapshots.
3. Add focused browser E2E coverage and broader accessibility testing.
4. Add PDF export only after the core collaboration and recovery behavior remains stable.

## Live deployment

Deployed to Heroku (`ajaia-docs-assessment`) at https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com/ on a Basic web dyno (`web=1:basic`) backed by `heroku-postgresql:essential-0`, `NODE_ENV=production`, and a dedicated `SESSION_SECRET`. Document writes and sharing grants were verified across an explicit `heroku restart`.
