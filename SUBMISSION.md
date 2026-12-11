# Ajaia Docs — Submission Index

## Status

**Complete and live on Heroku with managed PostgreSQL; automated API, restart-persistence, and browser QA suites passed, and walkthrough video is published.**

## Live URL & Links

- **Live App:** https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com/
- **Walkthrough Video (Loom):** https://www.loom.com/share/e6958979eb8e4ef8b053a6db4b375784
- **Source Repository:** https://github.com/azterizm/ajaia-docs
- **Demo accounts:** `maya@ajaia.demo`, `alex@ajaia.demo`, `sam@ajaia.demo` (password: `demo1234`, or one-click switching).

## Run and inspect

1. Run `npm install && npm run dev`.
2. Open http://localhost:5173 (or visit the live URL above).
3. Sign in as Maya, Alex, or Sam with password `demo1234`, or use one-click switching.
4. Run `npm test`, `npm run verify`, and `npm run qa:browser:live` for automated checks.

## Deliverables

- Source code: https://github.com/azterizm/ajaia-docs (excluding `node_modules`, environment secrets, and local database files).
- Setup and credentials: [README.md](README.md).
- Architecture and scope decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- AI-native workflow: [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).
- Walkthrough video: [WALKTHROUGH_VIDEO.txt](WALKTHROUGH_VIDEO.txt) — https://www.loom.com/share/e6958979eb8e4ef8b053a6db4b375784.
- Live deployment: https://ajaia-docs-assessment-2b4a9bf9ab07.herokuapp.com/ (Heroku Basic dyno + `heroku-postgresql:essential-0`, restart persistence verified).
- Screenshots: `docs/screenshots/` — workspace, editor, sharing, viewer mode, and import flow captured against the deployed HTTPS app.

## Implemented

Rich-text editing and formatting; inline rename; reliable autosave and manual save/retry; word and character counts; create/delete; TXT/Markdown/DOCX import with strict validation; owner/editor/viewer sharing and revocation; owned/shared navigation; search; direct links; responsive layout; dark mode; PostgreSQL/Drizzle with PGlite local fallback; HMAC cookie authentication; scrypt passwords; server sanitization; centralized errors; integration tests; and live Heroku deployment.

## Deliberately next

Yjs real-time collaboration, immutable document version snapshots, comments/suggestions, and Markdown/PDF export.
