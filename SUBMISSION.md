# Ajaia Docs — Submission Index

## Status

**Local implementation is ready for user acceptance. Heroku deployment and Loom recording are pending explicit approval after local testing.** No production URL is claimed.

## Run and inspect

1. Run `npm install && npm run dev`.
2. Open http://localhost:5173.
3. Sign in as Maya, Alex, or Sam with password `demo1234`, or use one-click switching.
4. Run `npm test` and `npm run verify` for automated checks.

## Deliverables

- Source code: this repository, excluding `node_modules`, environment secrets, and local database files.
- Setup and credentials: [README.md](README.md).
- Architecture and scope decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- AI-native workflow: [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).
- Walkthrough video: [WALKTHROUGH_VIDEO.txt](WALKTHROUGH_VIDEO.txt) — **pending**.
- Live deployment: **pending local acceptance**.
- Screenshots: `docs/screenshots/` — workspace, editor, sharing, viewer mode, and import flow captured during browser QA.

## Implemented

Rich-text editing and formatting; inline rename; reliable autosave and manual save/retry; word and character counts; create/delete; TXT/Markdown/DOCX import with strict validation; owner/editor/viewer sharing and revocation; owned/shared navigation; search; direct links; responsive layout; dark mode; PostgreSQL/Drizzle with PGlite local fallback; HMAC cookie authentication; scrypt passwords; server sanitization; centralized errors; and integration tests.

## Deliberately next

Yjs real-time collaboration, comments/version snapshots, and export. Deployment, restart-persistence verification, final production screenshots, and the 4-minute Loom remain in the post-acceptance handoff.
