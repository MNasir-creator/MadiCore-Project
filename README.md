# MediCore

**Healthcare, connected.** A healthcare management platform for a community clinic in
Islamabad and Rawalpindi, with separate patient, doctor and administrator portals.
Academic ICT project built with Next.js, TypeScript, Tailwind CSS and Supabase.

> Current state: **MVP complete.** Live at https://madicoreproject.vercel.app. Read the
> [project report](./docs/PROJECT_REPORT.md) for features, design decisions, testing and a demo script. Live at
> https://madicoreproject.vercel.app with real accounts, role-protected portals and a fully
> RLS-secured database. See [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md).

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, Partial Prefetching, Turbopack) |
| Language | TypeScript (strict) |
| UI | Tailwind CSS v4, shadcn-style components (`cva` + Radix), Lucide icons |
| Forms | React Hook Form + Zod v4 |
| Charts | Recharts |
| Backend | Supabase: Postgres + RLS, Auth, Storage, Realtime (Phase 2+) |
| Tests | Vitest (unit), SQL security suites, Playwright browser tests (local and live) |
| Hosting | Vercel |

## Getting started

Requirements: Node.js 20.9 or newer (22 LTS recommended) and npm.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase →
Project Settings → API Keys). Full setup, including how to become an administrator, is in
[`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md).

```bash
npm run dev
```

Open http://localhost:3000.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (also type-checks) |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Vitest unit tests |
| `npm run format` | Prettier (with Tailwind class sorting) |
| `npm run seed:demo` | Regenerate `supabase/seed.sql` (100 synthetic doctors, deterministic) |
| `npm run verify:demo` | Verify the seed in the database (needs `SUPABASE_SECRET_KEY`) |

## Project layout

```
src/app/(public)     landing, about, services, find-doctor, doctors/[id], contact, privacy, terms
src/app/(auth)       login, register, register/doctor, forgot-password
src/app/patient      patient portal (own layout and navigation)
src/app/doctor       doctor portal
src/app/admin        administrator portal
src/components       ui primitives, brand, layout, portal, shared
src/lib              supabase clients, auth, catalog, matching, validation, pulse, format
src/proxy.ts         session refresh and optimistic redirects (Next 16's middleware)
supabase/migrations  database schema, RLS policies, storage, reference data
tests/unit           Vitest tests
tests/security       SQL security suite (RLS and roles)
tests/e2e            browser tests against a running app
docs/                architecture, schema, design system
```

## Documentation

- [Architecture overview, ER diagram, roadmap, environment variables](./docs/ARCHITECTURE.md)
- [Database schema](./docs/DATABASE_SCHEMA.md) and [Supabase and Vercel setup](./docs/SUPABASE_SETUP.md)
- [Design system](./docs/DESIGN_SYSTEM.md) and the [pulse algorithm philosophy](./docs/design/pulse-philosophy.md)
- [Project report](./docs/PROJECT_REPORT.md), [development status](./DEVELOPMENT_STATUS.md) and [seed report](./docs/SEED_REPORT.md)

## Important notices

- **Not for emergencies.** In Pakistan, call 1122.
- The 100 doctor profiles are **synthetic** and are labelled as such. They are
  not real healthcare professionals.
- Technical safeguards don't amount to legal compliance. A real deployment would first need a
  review of Pakistani law, Islamabad Healthcare Regulatory Authority requirements and
  data-hosting rules.
- Never commit `.env.local`. Only `NEXT_PUBLIC_*` variables may reach the browser.
