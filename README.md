# Ajaia Docs

A focused collaborative document editor for small internal teams. Ajaia Docs combines rich-text writing, deterministic file import, explicit sharing roles, and reliable autosave in one calm workspace.

## Run locally

Requires Node.js 22 LTS and npm. No database installation, Docker container, account, or API key is required.

```bash
npm install
npm run dev
```

Open **http://localhost:5173**. The API runs on port 3100 and Vite proxies `/api` requests to it. Set `PORT` and `API_PORT` together to override it. Embedded PGlite creates persistent storage at `./data/pgdata` on first run.

### Demo accounts

Every account uses password **`demo1234`**. The login screen and bottom-left account menu also support one-click demo switching.

| Teammate | Email | Seeded access |
| --- | --- | --- |
| Maya Chen | `maya@ajaia.demo` | Owns Q3 Launch Brief and Private Hiring Notes |
| Alex Rivera | `alex@ajaia.demo` | Owns API Architecture Spec; edits Q3 Launch Brief |
| Sam Patel | `sam@ajaia.demo` | Starts without documents; useful for sharing and revocation tests |

## Product capabilities

- Rich text with bold, italic, underline, H1/H2/H3, bulleted and numbered lists, undo/redo, and a selection bubble menu.
- Debounced single-flight autosave, immediate `Cmd/Ctrl+S`, navigation flushing, retryable errors, live word and character counts, and persistent inline titles.
- Owner, editor, and viewer permissions enforced by the server. Owners can grant, change, and revoke access.
- Separate owned/shared views, direct document links, search, responsive navigation, and light/dark themes.
- `.txt`, `.md`, and `.docx` imports up to **2 MB** through a picker or drag-and-drop. Imports become editable documents named from the file.
- Strict extension, MIME, size, empty-content, and corrupt-DOCX validation. HTML is sanitized on the server before storage.

Real-time CRDT cursors, comments, version history, tables, anonymous links, and arbitrary attachments are intentionally out of scope. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Checks and production build

```bash
npm test          # Vitest + Supertest integration tests with in-memory PGlite
npm run verify    # TypeScript, Biome, production build, artifact assertions
npm run build
npm start         # Serves client/dist and /api from one origin; requires NODE_ENV=production
```

For a production-mode local check:

```bash
npm run build
NODE_ENV=production SESSION_SECRET=a-long-local-test-secret PORT=3100 npm start
```

Then open **http://localhost:3100**.

With the development server running, `npm run qa:browser` also exercises the full three-account workflow and captures screenshots in `docs/screenshots/`. Set `CHROME_PATH` to your Chromium executable; the default is `/Applications/Chromium.app/Contents/MacOS/Chromium` on macOS.

## Optional Docker PostgreSQL

The application uses PostgreSQL through Drizzle when `DATABASE_URL` is present:

```bash
docker compose up -d
export DATABASE_URL=postgresql://ajaia:ajaia@localhost:5432/ajaia_docs
npm run dev
```

Unset `DATABASE_URL` to return to PGlite. Set `PGLITE_DATA_DIR` to override the embedded storage location. Copy `.env.example` values into your environment as needed; no `.env` file is loaded implicitly.

## Live deployment

- **Production URL:** https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com/
- **Walkthrough Video:** https://www.loom.com/share/e6958979eb8e4ef8b053a6db4b375784
- **Repository:** https://github.com/azterizm/ajaia-docs
- **Stack:** Heroku Basic web dyno (`ajaia-docs-assessment`) + managed Heroku Postgres (`heroku-postgresql:essential-0`).
- **Demo login:** Sign in as Maya, Alex, or Sam with password `demo1234`, or use one-click switching.

## Reviewer documents

- [Architecture and tradeoffs](docs/ARCHITECTURE.md)
- [AI workflow](docs/AI_WORKFLOW.md)
- [Submission index](SUBMISSION.md)
- [Walkthrough video status](WALKTHROUGH_VIDEO.txt)
