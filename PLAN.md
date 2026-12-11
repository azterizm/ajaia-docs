# Ajaia Docs — Implementation Plan

> [!IMPORTANT]
> **Goal:** Ship a focused, rock-solid collaborative document editor (**Ajaia Docs**) at `/Users/abdiel/Code/ajaia-assessment` within the **4–6 hour** timebox that demonstrates strong product judgment, full-stack execution, clean engineering discipline, and a compelling 4-minute Loom presentation.

---

## 1. Requirements Coverage & Deliberate Scope

Every required surface from the assignment maps cleanly to a concrete, testable capability—with intentional scope cuts documented upfront so core quality never degrades.

| Requirement | In-Scope (Build Deep & Polished) | Intentionally Out of Scope (Explain in Architecture Note & Loom) |
|---|---|---|
| **1. Document Creation & Editing** | Create blank doc, inline rename, rich-text editing (**Bold**, **Italic**, **Underline**, **H1/H2/H3**, **Bulleted & Numbered Lists**, **Undo/Redo**), persistent top toolbar + selection BubbleMenu, reliable debounced autosave (`Saving...` / `Saved ✓` / retry) + `⌘/Ctrl+S`, live word count, delete (owner-only). | Simultaneous CRDT live cursors (Yjs), tables, inline image embedding, comments/suggestions, version history timeline. |
| **2. File Upload** | Upload **`.txt`**, **`.md`**, or **`.docx`** (up to **2 MB**) via button or drag-and-drop to create a new formatted, editable document. Filename seeds document title. Strict extension/MIME/size/empty validation with clear UI rules and error messages. | Arbitrary binary attachments, PDF/OCR parsing, multi-file batch import. |
| **3. Sharing & Access Control** | Document owner, grant/update/revoke access by teammate email (with quick-pick team list), **role-based permissions (`Can edit` / `Can view`)** *(high-signal stretch with minimal code)*, clear UI split between **My Documents** and **Shared with me** with owner & permission badges, strict server-side `403` enforcement. | Public link sharing to anonymous internet users, org/folder ACL hierarchies, email invite delivery. |
| **4. Persistence** | PostgreSQL via **Drizzle ORM (`pgTable`)**: managed **Heroku Postgres** (`essential-0`) in production; zero-config embedded **PGlite** fallback (or optional Docker Postgres via `DATABASE_URL`) locally so reviewers run without paying or installing services. | Multi-region replication, Redis session cluster, S3 object storage. |
| **5. Engineering Quality & Deliverables** | Zod validation, server-side HTML sanitization (XSS-proof), centralized error handling, **Vitest + Supertest** automated integration tests (CRUD, RBAC, sanitization, file import), live Heroku deployment (`heroku` CLI), `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`, screenshots, and Loom walkthrough. | Paid third-party APIs for reviewers, mandatory Docker setup for local run, E2E browser CI matrix. |

---

## 2. Inspiration Audit: What to Take vs. Leave Behind from `clever-page`

Reviewed `azterizm/clever-page` (last commit Nov 2025) across `app/`, `server/`, `schema.prisma`, and `scripts/`.

### Keep & Elevate (Proven Strengths)
- **TipTap v2 (ProseMirror) + `@tailwindcss/typography`:** Clean rich-text editing foundation (`Bold`, `Italic`, `Underline`, `Heading`, `History`, `Placeholder`) styled cleanly with `prose`. Extend with `BulletList`, `OrderedList`, and `ListItem` (required by prompt; absent in `clever-page`).
- **Floating-Card Two-Panel Workspace Aesthetic:** Calm rounded-panel sidebar + centered writing canvas, crisp typography (`Inter`), light/dark theme toggle, live sync status indicator (`Saving...` / `Saved ✓`), and document cards with title + plain-text `contentPreview`.
- **Node.js + Express + TypeScript Modular Backend:** Clean split of `routes/`, `services/`, `middleware/`, and `db/`, using **Zod** for validation and **Multer** for file uploads.
- **Single-Origin Production Serving:** Vite builds the SPA and Express serves both `/api/*` and static frontend assets from one origin—eliminating CORS headaches and cross-site cookie issues.
- **Biome** for fast, consistent formatting and linting.

### Leave Behind & Fix (Fragility / Over-Engineering Avoided)
- **Drop jQuery + 1,667-line `index.html` + 1,609-line `ui/editor.ts` + `window.*` globals:** Replace with **React 19 + TypeScript + `@tiptap/react`**. Declarative state eliminates DOM selector drift when switching demo users, toggling permissions, or renaming documents.
- **Drop KeystoneJS, MySQL, Redis, 4 Passport strategies, OpenAI, Stripe, i18next, and Playwright PDF:** Eliminate multi-service infrastructure so reviewers can run the entire stack locally in two commands with zero external dependencies or paid APIs.
- **Fix `clever-page`'s `processingSave` race condition (`app/src/tools/core/api.ts`):** In `clever-page`, typing while a save request was in flight silently dropped edits. Replace with a **single-flight save queue** using a `dirty` flag + document-ID guard + navigation/unload flush so edits are never lost and Doc A can never overwrite Doc B.
- **Fix `GET /docs/list` mutating the database (`server/src/routes/docs.ts`):** Keep all `GET` endpoints strictly read-only and idempotent (no background `deleteMany`).
- **Fix unsafe file uploads and unsanitized HTML storage:** Replace `multer.diskStorage` + unanchored extension regex + OpenAI text parsing with `multer.memoryStorage()`, strict extension/MIME/size checks, **deterministic local parsers** (`marked` for `.md`, `mammoth` for `.docx`, safe line-to-paragraph converter for `.txt`), and server-side **`sanitize-html`** allowlisting.
- **Fix uncaught Zod `.parse()` errors & `window.alert()` UX:** Use `.safeParse()` + centralized Express error handler returning structured `400/403/404/413` responses and clean UI toast/inline errors.
- **Fix manual SFTP zip deploys & committed `.env.production`:** Use clean environment variables and reproducible PaaS deployment; never commit secrets. Add real automated tests (missing in `clever-page`).

---

## 3. System Architecture & Tech Stack

```mermaid
flowchart LR
    UI["React 19 + Vite + Tailwind CSS + TipTap v2"] -->|"Same-Origin JSON & Multipart /api/*"| API["Express 4 + TypeScript (Heroku Basic Dyno)"]
    subgraph Backend["Server Pipeline"]
        API --> Auth["HMAC Cookie Auth (trust proxy)"]
        Auth --> Val["Zod Validation + RBAC Guard"]
        Val --> Docs["Document & Share Services"]
        Val --> Import["File Import Service (.txt / .md / .docx)"]
        Docs --> San["sanitize-html Allowlist"]
        Import --> San
    end
    San --> ORM["Drizzle ORM (Single pgTable Schema)"]
    ORM -->|"DATABASE_URL set (Prod / Docker)"| ProdDB["Heroku Postgres (essential-0, pg.Pool max: 5, TLS)"]
    ORM -->|"DATABASE_URL unset (Local / Tests)"| LocalDB["Embedded PGlite (./data/pgdata or in-memory)"]
```

### Stack Decisions

| Layer | Choice | Rationale |
|---|---|---|
| **Workspace Path** | `/Users/abdiel/Code/ajaia-assessment` | Clean dedicated repo (directory already exists, currently empty). |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS + `@tailwindcss/typography`, Lucide icons | Fast to build, crisp UI, declarative state, tiny bundle. |
| **Rich-Text Editor** | `@tiptap/react`, `@tiptap/starter-kit` (configured explicitly), `@tiptap/extension-underline`, `@tiptap/extension-placeholder` | Battle-tested ProseMirror core; carries forward your `clever-page` editor familiarity while adding list support and clean React state. |
| **Backend** | Node.js (Node 22 LTS on Heroku via `engines`), Express 4, TypeScript (`tsx` in dev), Zod, Multer (`memoryStorage`), `sanitize-html`, `marked`, `mammoth` | Minimal, familiar, deterministic, zero paid APIs, zero temp-file leaks on Heroku's ephemeral dyno filesystem. |
| **Auth / Sessions** | Stateless HMAC-SHA256 signed `HttpOnly` cookie (`SameSite=Lax`, `Secure` in prod with `app.set('trust proxy', 1)`) + `crypto.scrypt` password hashing | Zero Redis required; works cleanly behind Heroku's TLS router; enforces real server-side identity on every request. |
| **Database (Option 2B)** | **Drizzle ORM (`pgTable`):** `drizzle-orm/node-postgres` (`pg`) when `DATABASE_URL` is set (Heroku Postgres in prod + optional local Docker Postgres); embedded **`drizzle-orm/pglite`** (`@electric-sql/pglite`) fallback when `DATABASE_URL` is unset (zero-config local dev & in-memory `npm test`). | **Best of both worlds:** Production runs 100% on single-vendor Heroku Postgres (~1–3 ms same-VPC pooled TCP, real MVCC, pure-JS `pg` driver, zero cross-vendor failure domain) while reviewers can still run `npm install && npm run dev` and `npm test` locally without Docker or external accounts. |
| **Testing** | Vitest + Supertest | Fast, isolated integration tests against in-memory `PGlite` (real PostgreSQL dialect) with zero external services required. |
| **Deployment** | **100% Heroku via `heroku` CLI:** Basic Web Dyno + `heroku-postgresql:essential-0` *(GitHub Student Pack — always-on, zero cold start)* | Full Express server (`Procfile`: `web: npm start`) serves both `/api/*` and built Vite SPA; single vendor, automatic `DATABASE_URL`. |

> [!NOTE]
> **Production & Fallback Guardrails:**
> - **Heroku Postgres config:** Enable `ssl: { rejectUnauthorized: false }` in production and cap `pg.Pool` to `max: 5` (comfortably below `essential-0`'s 20-connection limit).
> - **PGlite safety check (Phase 1, Minute 5):** Verify `@electric-sql/pglite` cleanly opens/closes under Node v26.7.0 and `tsx watch` (with `SIGINT`/`SIGTERM` close hooks). If any file-lock friction appears during hot reload, cleanly default local dev to the included 10-line `docker-compose.yml` (`postgres:16-alpine`) while keeping in-memory `PGlite` for `npm test`.
> - **Cloud fallbacks (if Heroku hits any snag):** Azure App Service + Postgres, or Vercel / Cloudflare + Turso.

---

## 4. Data Model & Seeded Accounts

### Database Schema (3 PostgreSQL Tables)

```sql
-- 1. Seeded workspace users
users (
  id            TEXT PRIMARY KEY,          -- e.g. 'usr_maya'
  email         TEXT NOT NULL UNIQUE,      -- lowercase
  name          TEXT NOT NULL,
  role_title    TEXT NOT NULL,             -- e.g. 'Product Lead'
  avatar_color  TEXT NOT NULL,             -- deterministic badge hex
  password_hash TEXT NOT NULL,             -- scrypt hash (demo password: 'demo1234')
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
)

-- 2. Documents
documents (
  id              TEXT PRIMARY KEY,        -- crypto.randomUUID()
  title           TEXT NOT NULL DEFAULT 'Untitled Document',
  content_html    TEXT NOT NULL DEFAULT '<p></p>',
  content_preview TEXT NOT NULL DEFAULT '',
  owner_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
)

-- 3. Explicit sharing grants
document_shares (
  id          TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission  TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(document_id, user_id)
)
```

### Idempotent Seeded Demo Accounts & Starter Docs

All 3 accounts share password `demo1234` (for full login flow testing) **and** support 1-click demo switching from the login screen and bottom-left sidebar switcher:

| User | Email | Role | Seeded State (Designed for Instant Testing & Loom Demo) |
|---|---|---|---|
| **Maya Chen** | `maya@ajaia.demo` | Product Lead | Owns **"Q3 Launch Brief"** (shared with Alex as **Editor**) and **"Private Hiring Notes"** (unshared). |
| **Alex Rivera** | `alex@ajaia.demo` | Staff Engineer | Owns **"API Architecture Spec"** (shared with Maya as **Viewer**). Sees Maya's Q3 brief under **Shared with me**. |
| **Sam Patel** | `sam@ajaia.demo` | Product Designer | Starts with 0 shared docs — ideal for live-demoing access isolation (`403`) and granting/revoking access during the Loom! |

---

## 5. REST API Contract & Security Boundaries

All API responses return JSON: `{ data }` on success, `{ error: { code, message, details? } }` on failure.

### Auth & Account Switching
- `GET /api/health` — Liveness + DB ping.
- `GET /api/auth/users` — Public list of seeded teammate profiles (`id, name, email, roleTitle, avatarColor`) for login quick-select, account switcher, and Share modal picker.
- `GET /api/auth/me` — Current session user (or `401`).
- `POST /api/auth/login` — Email + password authentication (sets `HttpOnly` signed cookie).
- `POST /api/auth/switch` — 1-click switch among seeded accounts (`{ userId }`, controlled by `ENABLE_DEMO_SWITCH=true`).
- `POST /api/auth/logout` — Clears session cookie.

### Documents & Persistence
- `GET /api/documents?q=` — Strictly read-only. Returns `{ owned, sharedWithMe }` with owner info, `accessRole` (`'owner' | 'editor' | 'viewer'`), `shareCount`, `contentPreview`, and timestamps.
- `POST /api/documents` — Creates blank doc (`{ title? }`), returns `201`.
- `GET /api/documents/:id` — Requires `owner | editor | viewer` (`403` otherwise; `404` if missing). Returns full `contentHtml`, `accessRole`, owner details, and `shares` list (included when owner).
- `PATCH /api/documents/:id` — Requires `owner | editor` (`403` for `viewer` or unshared user). Validates `{ title?, contentHtml? }` via Zod, sanitizes `contentHtml` against strict TipTap allowlist (`h1, h2, h3, p, strong, b, em, i, u, ul, ol, li, br, blockquote, code, pre`), recomputes `contentPreview`, updates `updatedAt`.
- `DELETE /api/documents/:id` — **Owner only** (`403` for editors/viewers). Cascades shares; returns `204`.

### File Upload / Import
- `POST /api/documents/import` — `multipart/form-data` (`file` field), `multer.memoryStorage()`, **2 MB** cap.
  - Validates extension + MIME strictly (`.txt`, `.md`, `.docx` only). Rejects unsupported (`400`), empty (`400`), corrupt `.docx` (`400`), or oversized (`413`) files cleanly.
  - Parses deterministically: `.txt` (HTML-escaped paragraphs), `.md` (`marked`), `.docx` (`mammoth`).
  - Runs output through the exact same `sanitize-html` allowlist, derives title from filename stem (capped to 200 chars), saves as a new owned document, returns `201`.

### Sharing
- `GET /api/documents/:id/shares` — Owner only.
- `POST /api/documents/:id/shares` — Owner only; `{ email, permission: 'viewer' | 'editor' }`. Rejects self-share (`400`) and unknown email (`404`); upserts `(documentId, userId)` so updating permission is idempotent.
- `PATCH /api/documents/:id/shares/:userId` — Owner only; changes `'viewer' | 'editor'`.
- `DELETE /api/documents/:id/shares/:userId` — Owner only; revokes access immediately (`204`).

> [!TIP]
> **Optional Low-Risk Stretch (Only if ahead of timebox):** `GET /api/documents/:id/export?format=md` using `turndown` (~20 lines, zero DB changes) so users can download any document as Markdown. Strictly skipped if Phase 1–4 takes the full budget.

---

## 6. UI / UX Architecture

### Key Screens & Components
1. **Login / Demo Entry Screen** (when signed out):
   - Clean centered card with **Ajaia Docs** branding.
   - 1-click **"Continue as Maya / Alex / Sam"** teammate cards showing their role and sample docs, plus a standard email/password form (pre-documented `demo1234`) to show real auth backing.
2. **Main App Shell** (floating rounded two-panel layout inspired by `clever-page`):
   - **Left Sidebar (`272px` desktop, slide-over drawer on mobile):**
     - Brand mark + Light/Dark theme toggle (defaults to crisp Light mode for Google Docs familiarity; smooth Dark theme matching `clever-page`'s palette).
     - Primary **`+ New Document`** button + **`Import File`** button.
     - Instant search input filtering both sections.
     - **`My Documents`** section (owned docs, with collaborator count pill if shared).
     - **`Shared with me`** section (visually distinct divider, owner initials avatar + `Can edit` / `View only` pill).
     - **Bottom Account Switcher Card:** Active user avatar/name/email + 1-click switcher popover between Maya, Alex, and Sam + Sign out.
   - **Workspace Home (when no document is open):**
     - Two clear cards/tabs: **Owned by Me** and **Shared with Me** (title, preview snippet, owner, permission badge, relative updated time, hover quick-actions).
     - Clean **Drag-and-Drop File Import Zone** explicitly stating: *`Drop a .txt, .md, or .docx file (max 2 MB) to create an editable document.`*
   - **Document Editor View:**
     - **Top Bar:** Home/sidebar toggle, **inline editable title input** (debounced save + Enter/Blur commit; read-only for viewers), **Ownership/Role pill** (`Owner` / `Shared by Maya · Can edit` / `Shared by Maya · View only`), **Save Status Pill** (`Saved ✓` / `Saving...` / `Unsaved` / `Error — Retry`), **Share button** (Owner opens Share modal with count badge), and Owner **Delete** action (with confirmation modal).
     - **Formatting Toolbar** (persistent, familiar Google Docs bar; replaced by a calm **`View only — Ask Maya Chen for edit access`** banner for viewers):
       - Undo / Redo
       - Block Style selector (`Normal`, `Heading 1`, `Heading 2`, `Heading 3`)
       - `Bold`, `Italic`, `Underline` (active state highlight + shortcut tooltips)
       - `Bulleted List`, `Numbered List`
     - **Document Paper Canvas:** Max-width `780px` centered sheet, subtle selection BubbleMenu (`Bold / Italic / Underline`), TipTap `prose` typography, bottom bar with live word & character count + `⌘S to save`.
   - **Share Modal (Owner-only):**
     - Teammate selector dropdown / email input + permission toggle (`Can edit` / `Can view`) + `Share` button.
     - Active collaborators list with inline role switcher (`Can edit` ↔ `Can view`) and `Remove` button.
     - `Copy Document Link` button (direct URL `/docs/:id` works cleanly and enforces permissions on load).
   - **Import Modal:** Drag-and-drop or file picker, clear `.txt / .md / .docx (max 2 MB)` notice, inline error display for rejected files, instant redirect into newly imported editable document.

### Client Save Reliability Design (Fixing `clever-page`'s Save Bug)
- Single-flight autosave controller (`useDocumentAutosave` hook):
  1. Edits mark `dirty = true` and schedule a `600ms` debounced flush.
  2. When a `PATCH` is in flight, new edits simply set `dirty = true` again—never dropped.
  3. On `PATCH` completion, if `dirty` became `true` during the request, immediately fire one follow-up flush with the latest snapshot.
  4. Switching documents cancels pending debounce, flushes dirty edits against the *previous* `docId` before unmounting, and tags responses with `docId` so stale responses can never overwrite the newly opened document.
  5. `Cmd/Ctrl+S` flushes immediately; failed saves keep `dirty = true` and show an actionable **Retry** pill + toast.

---

## 7. Repository Layout

Single clean repository (zero multi-repo friction, single `npm install` + `npm run dev`):

```text
/Users/abdiel/Code/ajaia-assessment/
├── Procfile                  # Heroku process: web: npm start
├── docker-compose.yml        # Optional local PostgreSQL 16 (zero-config PGlite runs if omitted)
├── package.json              # Root scripts (dev, build, start, test, check) + engines.node: "22.x"
├── tsconfig.json
├── biome.json
├── .env.example
├── README.md                 # Local setup, supported file types, seeded accounts, live URL
├── SUBMISSION.md             # Reviewer index: links, credentials, status, next 2-4h roadmap
├── WALKTHROUGH_VIDEO.txt     # Loom video URL
├── docs/
│   ├── ARCHITECTURE.md       # Short architecture & prioritization note
│   ├── AI_WORKFLOW.md        # Honest, concrete AI-native workflow note
│   └── screenshots/          # Key product screenshots
├── client/                   # React 19 + Vite + Tailwind + TipTap frontend (builds to client/dist)
│   ├── index.html
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── api/              # Typed fetch client + error handling
│       ├── components/       # Sidebar, EditorToolbar, DocumentEditor, ShareModal, ImportModal, HomeView, LoginView, Toast
│       ├── hooks/            # useAuth, useDocuments, useDocumentAutosave, useTheme
│       └── styles/           # Tailwind + prose editor styles
└── server/                   # Express + Drizzle + Zod backend (serves /api/* + client/dist in prod)
    └── src/
        ├── app.ts            # Express app factory (imported by index.ts and tests)
        ├── index.ts          # Server entrypoint binding process.env.PORT + graceful shutdown
        ├── db/               # Drizzle pgTable schema, pg/PGlite adapter, auto-migrate, idempotent seed
        ├── middleware/       # auth, errorHandler, upload
        ├── routes/           # auth.ts, documents.ts, shares.ts
        ├── services/         # documentService.ts, shareService.ts, importService.ts, sanitize.ts
        └── tests/            # Vitest + Supertest integration test suites (in-memory PGlite)
```

---

## 8. Timeboxed Execution Plan (Target: 5 Hours, Max 6 Hours)

| Phase | Budget | Deliverables & Verification Gate |
|---|---|---|
| **Phase 1: Foundation, DB & Auth** | **45 min** | Scaffold `/Users/abdiel/Code/ajaia-assessment`, add `Procfile`, `docker-compose.yml`, and `"engines": { "node": "22.x" }`. Verify `PGlite` cleanly starts/closes on Node v26.7.0, write Drizzle `pgTable` schema + dual `pg`/`PGlite` adapter (`ssl: { rejectUnauthorized: false }` + `max: 5` for Heroku Postgres) + idempotent SQL schema init & 3-user/3-doc seed, implement HMAC cookie auth (`/api/auth/*`) with `trust proxy`. **Verify:** `npm run dev` boots with zero `.env`, auto-initializes `./data/pgdata`, `/api/health` and `/api/auth/users` return `200`. |
| **Phase 2: Backend APIs & File Import** | **75 min** | Implement `/api/documents`, `/api/documents/import` (`.txt`, `.md`, `.docx` via `marked` + `mammoth`), `/api/documents/:id/shares`, `sanitize-html`, RBAC guards (`owner`/`editor`/`viewer`), Zod validation, and error middleware. **Verify:** `tsc --noEmit` passes + curl/smoke checks for CRUD, upload, and `403` guards. |
| **Phase 3: Frontend Workspace & Editor** | **90 min** | Build React + Tailwind + TipTap v2 UI: Login screen, floating two-panel layout, Owned vs Shared sidebar/home, rich-text toolbar + BubbleMenu, reliable single-flight autosave + inline rename, Upload modal + drag-drop, Share modal, Account switcher, Light/Dark mode, and toast errors. **Verify:** Full manual flow in browser across all 3 users + refresh persistence. |
| **Phase 4: Automated Tests & Hardening** | **45 min** | Write **Vitest + Supertest** suite (against in-memory `PGlite`) covering: (1) Doc CRUD & persistence, (2) HTML XSS sanitization, (3) RBAC sharing (owner/editor/viewer/unshared/revoke), (4) `.txt`/`.md`/`.docx` import + invalid/oversized/empty file rejection. Fix any UX/responsive edge cases. **Verify:** `npm test`, `npm run build`, and `npm run check` all green. |
| **Phase 5: Heroku Deploy, Docs & Submission Bundle** | **45 min** | Authenticate `heroku` CLI (`heroku login`), create app (`heroku create`), attach managed Postgres (`heroku addons:create heroku-postgresql:essential-0`), set `SESSION_SECRET` & `NODE_ENV=production` via `heroku config:set`, deploy via `git push heroku main`, scale Basic dyno (`heroku ps:scale web=1:basic`), verify live URL end-to-end (including `heroku restart` persistence test!). Capture screenshots, write `README.md`, `docs/ARCHITECTURE.md`, `docs/AI_WORKFLOW.md`, `SUBMISSION.md`, and stage Google Drive folder contents. |

---

## 9. Verification & Quality Checklist

Before recording the Loom or submitting, verify every gate:
- [ ] **Fresh local run:** Clean clone + `npm install && npm run dev` works with zero manual DB setup or Docker (via `PGlite`), and also works when `DATABASE_URL` points to Docker Postgres.
- [ ] **Rich-text round-trip:** Create doc → apply Bold, Italic, Underline, H1/H2/H3, Bulleted List, Numbered List → rename title → wait for `Saved ✓` → hard refresh (`⌘R`) → every format and title persists intact.
- [ ] **Autosave stress test:** Type rapidly, switch immediately to another doc, switch back → zero lost keystrokes, zero cross-document overwrite.
- [ ] **File upload checks:** Upload sample `.txt`, `.md`, and `.docx` → formatted editable docs created with filename title; upload `.pdf`/`.png` and empty file → clean inline error, no crash, no ghost DB record.
- [ ] **Sharing & RBAC checks:**
  - Maya shares with Sam as **Viewer** → Sam sees it under **Shared with me** with `View only` badge, cannot edit in UI, and direct `PATCH` returns `403`.
  - Maya upgrades Sam to **Editor** → Sam edits & saves → Maya refreshes and sees Sam's changes; Sam still cannot delete or manage shares (`403`).
  - Maya revokes Sam → doc vanishes from Sam's list and direct URL returns access-denied state (`403`).
- [ ] **Automated tests:** `npm test` runs all integration tests in `< 5s` with 100% pass rate.
- [ ] **Live Heroku deployment:** All checks above pass on the deployed Heroku URL, **and** data survives `heroku restart` (verifying true external DB persistence, not ephemeral dyno disk).

---

## 10. 4-Minute Loom Walkthrough Script (Company Presentation)

Target length: **3:45–4:15** (strictly within the 3–5 minute limit). Keep two tabs or the built-in 1-click Account Switcher ready, plus one sample `.md` or `.docx` file and one unsupported file (e.g., `.png`) on your desktop.

1. **`0:00–0:30` — Problem Framing & Scope Discipline**
   - Open live deployed URL as **Maya Chen**.
   - Explain the goal: a lightweight, reliable internal team doc editor for Ajaia—prioritizing depth across editing, import, sharing, and persistence rather than shallowly cloning all of Google Docs.
2. **`0:30–1:25` — Core Editing & Persistence**
   - Click **`+ New Document`**, rename inline to *"Ajaia Onboarding Guide"*.
   - Demonstrate **H1/H2**, **Bold**, **Italic**, **Underline**, **Bulleted** & **Numbered Lists**, and Undo/Redo.
   - Point out the **`Saving...` → `Saved ✓`** single-flight autosave indicator and word count, then **hard-refresh the browser** to prove formatted persistence.
3. **`1:25–2:05` — File Upload Workflow**
   - Click **`Import File`** (or drag-and-drop) and point out the clear UI rules (`.txt`, `.md`, `.docx` · max 2 MB).
   - Briefly show a rejected file (`.png`) producing a clean validation error, then import a real **`.docx` or `.md`** file—opening immediately as a formatted, editable persisted document with title inferred from filename.
4. **`2:05–3:05` — Sharing, Visibility & Permissions**
   - Click **Share** on the document, pick **Sam Patel**, grant **`Can view`**.
   - Use the bottom-left **Account Switcher** to switch to **Sam Patel** in 1 click → point out the clear separation between **My Documents** and **Shared with me** + owner/role badge.
   - Open the shared doc → show the **View-only** banner (editing disabled in UI and enforced as `403` on the API).
   - Switch back to **Maya**, upgrade Sam to **`Can edit`**, switch to **Sam**, add a bullet point, wait for `Saved ✓`, switch back to **Maya** and open the doc to confirm Sam's edit persisted. Mention revoking access works instantly.
5. **`3:05–3:45` — Architecture, Tradeoffs & What Was Cut**
   - Briefly highlight key decisions: TipTap + React + Express + Drizzle PostgreSQL hosted end-to-end on Heroku (managed Heroku Postgres in prod for ~1–3 ms same-region reliability + embedded PGlite fallback locally so reviewers run `npm run dev` and `npm test` with zero Docker/setup), server-side `sanitize-html`, single-flight autosave queue, and Vitest + Supertest RBAC/import tests.
   - Call out what was deliberately cut (real-time CRDT cursors, comments, version history) and what you'd build next in 2–4 hours (Yjs collaboration + Markdown/PDF export + document version snapshots).
6. **`3:45–4:15` — Practical AI-Native Workflow**
   - Summarize how you used AI without outsourcing judgment: accelerated boilerplate/scaffolding/tests, rejected overly heavy or unsafe AI suggestions (e.g., kept deterministic local parsers instead of LLM parsing, enforced strict server-side sanitization & single-flight autosave), and verified via automated tests + full browser QA.

---

## 11. Submission Deliverables Checklist (Google Drive Folder)

- [ ] `source-code/` (clean repository export without `node_modules/`, `.env`, or local DB files) + GitHub repository link
- [ ] `README.md` (2-command local setup, supported upload formats, seeded accounts & credentials, test command, live URL)
- [ ] `docs/ARCHITECTURE.md` (concise architecture, priorities, tradeoffs, and 2–4h next steps)
- [ ] `docs/AI_WORKFLOW.md` (tools used, speedups, specific AI output modified/rejected, verification discipline)
- [ ] `SUBMISSION.md` (single reviewer entry point listing every deliverable, live URL, demo credentials, video URL, and complete/next summary)
- [ ] `WALKTHROUGH_VIDEO.txt` (unlisted Loom link)
- [ ] `docs/screenshots/` (Workspace view, Rich-text editor, Share modal, Viewer read-only state, Import flow)

