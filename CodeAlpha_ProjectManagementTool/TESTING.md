# Verification — 2026-12-22

- npm install and Prisma client generation: passed.
- Prisma schema synchronization against an actual local PostgreSQL database: passed.
- Vite production build: passed.
- Automated REST/Socket.IO integration test: passed (1 test covering registration, login, project roles, task creation and movement, comments, notifications, membership revocation). See server/test/integration.test.js.
- Headless Chromium browser smoke test: passed. Registered an account, created a project and four cards across the board, opened task details, added a comment, and changed a task status via the status selector. Captured and inspected the desktop layout.
- No browser JavaScript errors during the successful smoke test.

Not verified: public deployment, physical mobile devices, performance at scale, password recovery (not implemented), security audit. Validate your own local environment and review the README before publishing.
