# Orbit — Collaborative Project Management

**CodeAlpha Full Stack Development Internship · Task 3**

Orbit is an original, responsive project workspace for small teams. Create a project, invite registered teammates, assign work, move cards across a Kanban board, discuss tasks, and receive live notifications.

## Features

- Register and sign in with a hashed password and HTTP-only JWT session cookie.
- Create, edit and delete group projects; owner-only team management.
- Kanban and list views with To do, In progress, In review and Done states.
- Drag-and-drop task movement, plus a keyboard-accessible status selector.
- Task creation, editing, deletion, priorities, deadlines and member assignment.
- Per-task comment threads and activity counts.
- Live board refreshes and notification delivery using Socket.IO.
- Search, priority and assigned-to-me filters; progress summary.
- Responsive workspace UI and authenticated REST API.
- PostgreSQL persistence with Prisma; integration tests and GitHub Actions CI.

## Stack & architecture

React 19 + Vite + CSS / Lucide icons → Express REST API + Socket.IO → Prisma ORM → PostgreSQL.

All project routes enforce server-side project membership. Only owners may modify project settings or membership. Team members can create and edit tasks and comments. WebSocket subscriptions also check project membership.

## Local development

Requirements: Node.js 22 LTS (or compatible Node 20.19+), npm, and Docker Desktop with Compose (or an existing PostgreSQL database). On Windows use PowerShell.

1. Extract/clone the repository and open its root in a terminal.
2. Copy the environment template: `Copy-Item .env.example .env` (PowerShell) or `cp .env.example .env` (macOS/Linux).
3. Generate a unique signing secret with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Replace the placeholder `JWT_SECRET` inside `.env`. Never commit `.env`.
4. Start the database and install dependencies:

   ```sh
   docker compose up -d --wait
   npm ci
   npm run db:generate
   npm run db:push
   npm run dev
   ```

5. Visit **http://localhost:5173**. Register a test account, create a project and add tasks. Register a second account in a separate browser profile; invite it by its registered email and try collaboration.

The database runs on port 5433; the API runs on 4000, and the Vite UI on 5173. If using a remote database, replace `DATABASE_URL`. For production-like local operation, run `npm run build` and `npm start` instead of `npm run dev`, then visit http://localhost:4000.

## Demonstration script

1. Create a project called **Website redesign**.
2. Add tasks: research (Done), homepage design (In progress), accessibility review (In review), launch checklist (To do).
3. Invite a second test account and assign them a task.
4. Open the teammate's workspace and observe the assignment notification.
5. Move a card to Done, confirm the progress bar and other user's board update.
6. Open task details, comment, and show the thread on the teammate's screen.
7. Show the list view, search/filter, mobile layout, API, Prisma schema and tests.

## API overview

| Method | Endpoint | Access |
|---|---|---|
| GET | /api/health | Public |
| POST | /api/auth/register, /api/auth/login, /api/auth/logout | Account/session |
| GET | /api/auth/me | Signed-in |
| GET / POST | /api/projects | Signed-in |
| GET / PATCH / DELETE | /api/projects/:id | Member / owner for changes |
| POST | /api/projects/:id/members | Owner |
| DELETE | /api/projects/:id/members/:userId | Owner |
| POST | /api/projects/:id/tasks | Member |
| PATCH / DELETE | /api/tasks/:id | Member |
| GET / POST | /api/tasks/:id/comments | Member |
| GET | /api/notifications | Signed-in |
| POST | /api/notifications/read | Signed-in |

Socket events: project:join → permission-checked subscription; project:changed → board refresh; notification:changed → notification refresh.

## Database

- User → Membership → Project (many-to-many).
- Project → Task (one-to-many).
- Task → Comment (one-to-many).
- User → Notification (one-to-many).
- Task includes creator, optional member assignee, priority, status and due date.

## Test and build

Use a dedicated disposable database for tests; the suite creates and cleans up test accounts and projects.

```sh
npm run build
npm test
```

The integration suite checks authentication, role enforcement, unauthorised access rejection, membership, task creation/movement, comments, notifications and actual Socket.IO events. CI starts a disposable PostgreSQL service.

## Production deployment

1. Provision PostgreSQL and set `DATABASE_URL` to its protected connection string.
2. Set `JWT_SECRET` to a unique high-entropy secret and `NODE_ENV=production`. Set `TRUST_PROXY=1` only when behind exactly one trusted proxy.
3. Run `npm ci`, `npm run db:generate`, `npm run build`, and apply the checked-in migration with `npm run db:migrate`.
4. Start with `npm start`. Deploy behind HTTPS with WebSocket upgrade support on the same origin. Do not use the development Compose password outside your machine.
5. Configure environment backups, database network restrictions, log monitoring and dependency updates.

This is a portfolio-grade single-server application, not an audited enterprise system. Production improvements include email verification, password reset, stronger session revocation, backups, abuse monitoring, granular task roles, and multi-instance Socket.IO adapters. No external hosting or accounts are provisioned by this repository.

## Repository structure

```
CodeAlpha_ProjectManagementTool/
├── client/                 React frontend
│   ├── index.html
│   └── src/
│       ├── api.js
│       ├── main.jsx
│       └── styles.css
├── server/
│   ├── prisma/             Schema and initial migration
│   ├── src/                Express, authentication, Socket.IO
│   └── test/               API & realtime integration tests
├── .github/workflows/ci.yml
├── .env.example
├── compose.yaml
├── package.json
├── package-lock.json
└── vite.config.js
```

## CodeAlpha submission

Suggested repository: **CodeAlpha_ProjectManagementTool**. Create an empty repository using GitHub, then from the local project folder:

```sh
git init -b main
git add .
git commit -m "Complete CodeAlpha Task 3 - Orbit project management"
git remote add origin https://github.com/YOUR_USERNAME/CodeAlpha_ProjectManagementTool.git
git push -u origin main
```

Replace YOUR_USERNAME with your own handle. Upload a demo video showing the features above, explain how the API and database enforce access, and use the internship submission form. Do not publish secrets or real personal information in the video.

```sh
in termenal
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
change this id in .env 
df321699398......................................................

```sh
docker compose up -d --wait
npm ci
npm run db:generate
npm run db:push

now 
npm run dev