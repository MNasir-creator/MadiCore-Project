# Development status

Legend: ✅ implemented and tested · 🟡 simulated or interface only · ⏳ pending

_Last updated: 2026-12-05 — end of Phase 2._

## Phase 1 — Foundation ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Next.js 16 + TypeScript + Tailwind v4 scaffold | ✅ | Cache Components and Partial Prefetching on |
| Design tokens, fonts, type scale | ✅ | `src/app/globals.css`, `docs/DESIGN_SYSTEM.md` |
| UI primitives (button, inputs, select, field, badge, panel) | ✅ | shadcn-style, written by hand because the shadcn registry is unreachable from the build environment |
| Interactive ECG "pulse monitor" | ✅ | Seeded synthesis, pointer raises the rate, reduced-motion still strip, pauses off-screen |
| Public pages: home, about, services, find-doctor, doctor detail, contact, privacy, terms | ✅ | |
| Concern → specialty suggestions + emergency red-flag warning | ✅ | Deterministic, from `src/lib/catalog` |
| Find-doctor filters UI (name, specialty, location, mode, date, sort) | 🟡 | Form works via URL params; results need Phase 3 directory |
| Auth screens: login, patient register, doctor application, forgot password | 🟡 | Full client validation; submitting shows a "not connected yet" notice |
| Contact form | 🟡 | Validates; delivery comes in Phase 2 (`contact_messages`) |
| Patient / doctor / admin portals with separate layouts and navigation | 🟡 | Real layouts with empty states, **no sample data**; not access-protected until Phase 2 |
| Error, loading, not-found and global-error states | ✅ | |
| Security headers | ✅ | nosniff, frame DENY, referrer, permissions, HSTS. CSP comes in Phase 9 |
| Unit tests | ✅ | 33 passing (validation, matching, emergency detection, waveform, formatting) |

### Tests performed

- `npm test`: 4 files, 33 tests passing.
- `npm run lint` and `npm run typecheck`: clean.
- `npm run build`: 43 routes generated. `/find-doctor` and `/doctors/[id]` are partially prerendered.
- Playwright smoke run against the production build: every page returns 200 (404 page returns 404), no
  console errors, registration shows 7 inline errors on an empty submit, the mobile portal menu opens,
  and reduced-motion renders a static ECG strip.

### Known issues / limitations

- Portals are reachable without signing in (they contain no data). `proxy.ts` and server-side role
  checks arrive in Phase 2.
- Online-consultation links aren't implemented. They will be shown only when a real video provider
  is configured.
- The doctor-application file picker validates type and size but doesn't upload yet.

## Phase 2 — Supabase backend ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Cloud project `medicore` (Mumbai) + Vercel env vars | ✅ | Live at madicoreproject.vercel.app |
| Migrations: 15 enums, 38 tables (all with RLS), 1 view, 88 policies, helpers, triggers | ✅ | `supabase/migrations/`, applied to cloud |
| RLS on every table, deny-by-default grants, column-level updates | ✅ | Verified by security suite |
| Double-booking exclusion constraint, status transition rules | ✅ | Tested |
| Prescription immutability after finalising | ✅ | Tested |
| Inventory ledger (no negative stock, append-only) | ✅ | Tested |
| Invoice totals/payment status derived server-side | ✅ | Tested |
| Private storage buckets + path-based policies | ✅ | Credential upload tested end to end |
| Sign-up trigger (patient role / pending doctor application) | ✅ | Tested |
| Admin RPCs: approve/reject application, roles, account status, publication | ✅ | DB-tested; admin UI comes in Phases 5 and 8 |
| Controlled admin bootstrap (SQL editor only) | ✅ | See docs/SUPABASE_SETUP.md |
| Supabase SSR clients, `proxy.ts` session refresh, protected routes | ✅ | |
| Real login, logout, patient registration, doctor application, password reset | ✅ | Login/logout tested end to end |
| Email confirmation handlers (`/auth/callback`, `/auth/confirm`) | ✅ | Needs the dashboard URL settings |
| Role-gated patient / doctor / admin portals | ✅ | Tested: patient can't open doctor/admin |
| Doctor application status page with credential upload | ✅ | Tested |
| Contact form stored in database | ✅ | Tested |
| Generated database types | ✅ | `src/types/database.ts` |
| MFA for privileged accounts | ⏳ | Phase 9 |
| Realtime channel policies | ⏳ | Phase 7 (chat) |

### Tests performed

- Database security suite (`tests/security/rls.test.sql`): **83 + 11 checks pass** on the cloud
  database, including patient isolation, self-promotion attempts, pending-doctor restrictions,
  unrelated-doctor access, receptionist/pharmacist limits, chat privacy, anonymous access, double
  booking, prescription locking, stock ledger and invoice maths. The suite found one real bug
  (anonymous visitors couldn't read the public directory), fixed in migration `…110138`.
- End-to-end browser test (`tests/e2e/auth-flows.cjs`) against the cloud database: 12/12 pass.
- Unit tests: 52 pass. Lint, typecheck and production build: clean.
- All test accounts and data were removed afterwards.

### Known issues / limitations

- **Email delivery:** Supabase's built-in email only reaches members of your Supabase team. Other
  people can't register until custom SMTP is set (docs/SUPABASE_SETUP.md, step 4).
- The URL configuration and email templates must be set in the Supabase dashboard (step 1–2).
- Portal screens other than the dashboards still show "not connected yet" until their phases.

## Next: Phase 3 — 100 synthetic doctors

Deterministic seed script (`scripts/seed-demo-doctors.ts`) with upserts on `seed_key`, the country
distribution from the brief, specialties, qualifications from fictional institutions, Islamabad and
Rawalpindi availability, labelled demo ratings and illustrative procedures, then
`scripts/verify-demo-data.ts` and a seed report. The find-doctor page then reads the directory.
