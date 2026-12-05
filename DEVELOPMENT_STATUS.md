# Development status

Legend: ✅ implemented and tested · 🟡 simulated or interface only · ⏳ pending

_Last updated: 2026-12-05 — end of Phase 1._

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

## Next: Phase 2 — Supabase backend

1. `supabase init` with local Docker stack; migrations for enums, all tables, indexes, constraints.
2. `private` schema helper functions; RLS policies for every table; storage buckets and policies.
3. Auth: `@supabase/ssr` clients, `proxy.ts` session refresh, sign-up with email verification,
   patient role trigger, doctor application flow, password reset, role-based redirects.
4. Security tests against the local database (patient isolation, role escalation attempts).

### Decisions needed from you before or during Phase 2

- A Supabase project (or confirmation to develop against local Supabase first).
- Clinic cancellation policy: how many hours before an appointment a patient may cancel or reschedule.
