# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Assessor App

- Web app at `/` (artifact `assessor`); API at `/api` (artifact `api-server`).
- **Auth**: Clerk Auth (Replit-managed) with Google sign-in + email/password. Routes:
  - `/` — public landing (signed-out) / redirects to `/dashboard` (signed-in)
  - `/sign-in/*?` and `/sign-up/*?` — Clerk-rendered, branded with shadcn theme
  - `/dashboard`, `/frameworks`, `/assessments/*` — auth-gated
- **Roles**: `users` table tracks `is_admin`. The first user to sign in is auto-promoted to admin; additional admins can be added via the `ADMIN_EMAILS` env var (comma-separated). API exposes `GET /api/me`.
- **Ownership**: `assessments.owner_id` (text, nullable for legacy rows). `requireAuth` middleware on all assessment + framework routes; non-admin users only see/modify their own assessments. Admins see everything and are the only ones who can create/edit/delete custom frameworks.
- **Admin user management**: Admins see a "Users" link in the dashboard header that opens `/admin/users`. From there they can promote/demote evaluators (the last admin cannot be demoted), reassign all of one evaluator's assessments to another, move individual assessments between evaluators, and bulk-assign legacy unassigned assessments to a real owner. Backed by `routes/admin.ts` (`GET /api/admin/users`, `PATCH /api/admin/users/:id`, `PATCH /api/admin/assessments/:id/reassign`, `POST /api/admin/assessments/bulk-reassign`, `GET /api/admin/users/:id/assessments`).
