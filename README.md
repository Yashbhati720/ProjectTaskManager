# Project Tracker (Admin/Member RBAC)

Full-stack web app to create projects, manage teams, assign tasks, and track progress.

## Tech

- Backend: Express + TypeScript + Prisma (SQLite) + JWT auth
- Frontend: React + Vite + TypeScript

## Quickstart

### 1) Install

```bash
npm install
```

### 2) Backend env

Create `server/.env`:

```bash
DATABASE_URL="file:./dev.db"
JWT_SECRET="dev-secret-change-me"
```

### 3) Migrate + run

```bash
npm run prisma:migrate -w server
npm run dev:server
```

In another terminal:

```bash
npm run dev:client
```

- API: `http://localhost:4000`
- Web: `http://localhost:5173`

## Roles model

- Users become **Admin** of a project when they create it.
- Admins can manage members and all tasks in the project.
- Members can create tasks, and can update tasks assigned to them (plus read all project tasks).
