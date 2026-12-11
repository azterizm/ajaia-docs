# AI Workflow

## Where AI accelerated delivery

An AI coding assistant translated the implementation plan into the React/Express scaffold, Drizzle schema, route handlers, TipTap components, responsive styling, and integration-test fixtures. It also generated the initial DOCX fixture and verification scripts. This left product judgment focused on access boundaries, save reliability, and the reviewer experience.

Modern Web Guidance supplied native dialog, responsive layout, accessibility, and theme recommendations. Native `<dialog>` elements provide focus containment, Escape dismissal, and top-layer behavior without a custom focus trap.

## Modified output

The first autosave design was replaced with a small framework-independent queue so in-flight edits and navigation flushes could be tested directly. Normal requests do not use `keepalive`, avoiding browser payload limits; disposal does. Viewer bubble-menu controls were removed rather than merely disabling the editor surface.

Integration tests exposed two implementation mistakes that were corrected before delivery: PGlite rejects multiple statements in one prepared query, and scrypt verification must decode the hexadecimal salt before deriving the comparison hash. Test fixtures also caught malformed newline escaping. These are examples of generated code being treated as untrusted until executed.

## Rejected

- **LLM document parsing:** rejected in favor of deterministic Marked, Mammoth, and escaped text conversion. It would add cost, latency, secrets, and unpredictable output.
- **CRDT presence and broad Google Docs parity:** rejected for this timebox. Reliable single-user editing with explicit roles provides a stronger core.
- **Custom modal focus management:** rejected in favor of native dialog semantics.
- **Automatic failure retry loops:** rejected because persistent outages would create request storms and misleading status. Failures stay dirty and expose a manual Retry action.
- **A fabricated deployment or video URL:** rejected. Submission documents explicitly mark both as pending.

## Verification discipline

Vitest and Supertest cover authentication, CRUD, XSS sanitization, owner/editor/viewer/unshared/revoked access, all three import formats, invalid MIME types, empty and corrupt files, and the 2 MB limit. Save-queue tests cover edits during an in-flight request, failed-save retry behavior, and navigation disposal. TypeScript, Biome, and production builds run separately. Browser QA covers the complete three-account workflow before any deployment step.
