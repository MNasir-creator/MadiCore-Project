# MediCore

**Healthcare, connected.** A healthcare management platform for a community clinic in
Islamabad and Rawalpindi, with separate patient, doctor and administrator portals.
Academic ICT project built with Next.js, TypeScript, Tailwind CSS and Supabase.

> Current state: **Phase 1 (foundation) complete.** The public site, auth screens and the three
> portal shells work. Supabase (database, auth, RLS) is Phase 2. See
> [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md).

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components, Partial Prefetching, Turbopack) |
| Language | TypeScript (strict) |
| UI | Tailwind CSS v4, shadcn-style components (`cva` + Radix), Lucide icons |
| Forms | React Hook Form + Zod v4 |
| Charts | Recharts (Phase 8) |
| Backend | Supabase: Postgres + RLS, Auth, Storage, Realtime (Phase 2+) |
| Tests | Vitest (unit); Playwright and Supabase local DB tests from Phase 2 |
| Hosting | Vercel |

## Getting started

Requirements: Node.js 20.9 or newer (22 LTS recommended) and npm.

```bash
npm install
```

```bash
cp .env.example .env.local
```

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

## Project layout

```
src/app/(public)     landing, about, services, find-doctor, doctors/[id], contact, privacy, terms
src/app/(auth)       login, register, register/doctor, forgot-password
src/app/patient      patient portal (own layout and navigation)
src/app/doctor       doctor portal
src/app/admin        administrator portal
src/components       ui primitives, brand, layout, portal, shared
src/lib              catalog (specialties, concerns), matching, validation, pulse, format
tests/unit           Vitest tests
docs/                architecture, schema, design system
```

## Documentation

- [Architecture overview, ER diagram, roadmap, environment variables](./docs/ARCHITECTURE.md)
- [Database schema (proposed)](./docs/DATABASE_SCHEMA.md)
- [Design system](./docs/DESIGN_SYSTEM.md) and the [pulse algorithm philosophy](./docs/design/pulse-philosophy.md)
- [Development status](./DEVELOPMENT_STATUS.md)

## Important notices

- **Not for emergencies.** In Pakistan, call 1122.
- Demonstration doctor profiles (Phase 3) are **synthetic** and are labelled as such. They are
  not real healthcare professionals.
- Technical safeguards don't amount to legal compliance. A real deployment would first need a
  review of Pakistani law, Islamabad Healthcare Regulatory Authority requirements and
  data-hosting rules.
- Never commit `.env.local`. Only `NEXT_PUBLIC_*` variables may reach the browser.
