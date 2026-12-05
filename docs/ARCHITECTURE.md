# MediCore — Architecture Overview

> Healthcare, connected. A healthcare management platform for a community clinic
> serving Islamabad and Rawalpindi. Academic ICT project, built with professional practice.

## 1. System context

```
                 ┌──────────────────────────────────────────────┐
 Patient ───────▶│                                              │
 Doctor  ───────▶│   Next.js App Router (Vercel)                │
 Admin / Staff ─▶│   ├─ Server Components  (read, render)       │
                 │   ├─ Server Actions     (mutations)          │
                 │   ├─ Route Handlers     (/api: PDF, AI, cron)│
                 │   └─ proxy.ts           (session refresh,    │
                 │                          optimistic redirects)│
                 └───────┬───────────────────────┬──────────────┘
                         │ @supabase/ssr         │ server-only secret key
                         │ (user JWT, RLS)       │ (outbox worker, PDF store)
                 ┌───────▼───────────────────────▼──────────────┐
                 │ Supabase                                      │
                 │  Auth · PostgreSQL + RLS · Storage (private)  │
                 │  Realtime (private channels) · Edge Functions │
                 └───────┬───────────────────────┬──────────────┘
                         │                       │
                 Email provider (Resend)   SMS provider (TBD, PK-capable)
                 LLM provider (optional, consented, de-identified text only)
```

### Guiding principles

1. **The database is the security boundary.** Every table exposed through the Supabase
   API has Row Level Security, deny-by-default. UI role checks are for UX only.
2. **User-context first.** Server code talks to Supabase with the signed-in user's
   session so RLS applies. The secret key is used only in narrow, server-only modules
   (notification outbox worker, PDF upload, seeding) and never imported by UI code.
3. **Business rules live in PostgreSQL where they must be atomic** (booking, invoice
   totals, payments, stock ledger, prescription finalisation) via `SECURITY DEFINER`
   RPCs with a fixed `search_path` and explicit authorisation checks.
4. **Demo data is labelled data.** Every synthetic row carries `is_demo = true` and the
   UI renders the required disclaimers from that flag, never from hard-coded copy.
5. **No secrets in the browser.** Only `NEXT_PUBLIC_*` values reach client bundles.

## 2. Layers and how modules talk to each other

| Layer | Location | Responsibility |
|---|---|---|
| UI primitives | `src/components/ui` | Buttons, inputs, badges — stateless, shadcn-style (`cva` + Radix) |
| Feature UI | `src/components/{patient,doctor,admin,shared,layout,brand}` | Composes primitives; no data access |
| Routes | `src/app/**` | Server Components fetch via services; Client Components only for interaction |
| Server Actions | `src/app/**/actions.ts` | Validate input (Zod) → call service → `revalidateTag` |
| Services | `src/services/*` | Use-case logic (book appointment, finalise prescription). Call `lib/database` queries/RPCs |
| Data access | `src/lib/database`, `src/lib/supabase` | Typed Supabase clients (browser / server / admin) and query functions |
| Auth & authorisation | `src/lib/auth`, `src/lib/security` | `getCurrentUser()`, `requireRole()`, audit logging |
| Validation | `src/lib/validation` | Zod schemas shared by forms and server actions |
| Matching | `src/lib/matching` | Deterministic concern→specialty engine, weighted scoring, optional LLM classifier |
| Notifications | `src/lib/notifications` | In-app writer, outbox enqueue, email/SMS provider interfaces |
| PDF | `src/lib/pdf` | Server-side document rendering → private Storage → signed URL |

Request flow for a mutation (example: booking):

```
BookingForm (client, RHF+Zod)
  └─▶ bookAppointment server action  ── Zod re-validates on server
        └─▶ services/appointments.book()
              └─▶ supabase.rpc('book_appointment', …)   ← runs as the user, RLS + checks
                    ├─ verifies availability & time-off
                    ├─ inserts appointment (exclusion constraint blocks overlap)
                    ├─ inserts in-app notification
                    └─ enqueues notification_outbox rows (idempotency key)
        └─▶ revalidateTag('appointments:<patientId>')
Outbox worker (cron Route Handler / Edge Function, secret key)
  └─▶ claims pending rows → provider.send() → marks sent / failed + retry
```

### Rendering model (Next.js 16, Cache Components)

- `cacheComponents` and `partialPrefetching` are enabled. Public, non-personal content
  (directory, specialties) is cached with `'use cache'` + `cacheTag`.
- Anything that reads the session (`cookies()`) streams inside `<Suspense>`; the portal
  shells prerender instantly and personal data streams in.
- `src/proxy.ts` (Next 16's renamed middleware) refreshes the Supabase session cookie and
  performs *optimistic* redirects only. Real authorisation happens in the data access layer
  and in RLS.

## 3. Proposed database relationships

See [`DATABASE_SCHEMA.md`](./DATABASE_SCHEMA.md) for every column. Relationship overview:

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  PROFILES ||--o{ USER_ROLES : has
  PROFILES ||--o| PATIENT_PROFILES : "is patient"
  PROFILES ||--o| DOCTOR_PROFILES : "is doctor (null for demo)"
  PROFILES ||--o{ DOCTOR_APPLICATIONS : submits
  DOCTOR_PROFILES ||--|| DOCTOR_DIRECTORY_PROFILES : "public projection"
  DOCTOR_PROFILES ||--o{ DOCTOR_SPECIALIZATIONS : ""
  SPECIALIZATIONS ||--o{ DOCTOR_SPECIALIZATIONS : ""
  DOCTOR_PROFILES ||--o{ DOCTOR_QUALIFICATIONS : ""
  DOCTOR_PROFILES ||--o{ DOCTOR_AVAILABILITY : ""
  CLINIC_LOCATIONS ||--o{ DOCTOR_AVAILABILITY : ""
  DOCTOR_PROFILES ||--o{ DOCTOR_TIME_OFF : ""
  PATIENT_PROFILES ||--o{ APPOINTMENTS : books
  DOCTOR_PROFILES ||--o{ APPOINTMENTS : attends
  CLINIC_LOCATIONS ||--o{ APPOINTMENTS : "in-person at"
  APPOINTMENTS ||--o| CONSULTATIONS : produces
  CONSULTATIONS ||--o{ PRESCRIPTIONS : ""
  PRESCRIPTIONS ||--o{ PRESCRIPTION_ITEMS : ""
  APPOINTMENTS ||--o{ MEDICAL_RECORDS : ""
  APPOINTMENTS ||--o{ INVOICES : billed
  INVOICES ||--o{ INVOICE_ITEMS : ""
  INVOICES ||--o{ PAYMENTS : ""
  MEDICINES ||--o{ INVENTORY_BATCHES : ""
  SUPPLIERS ||--o{ INVENTORY_BATCHES : ""
  INVENTORY_BATCHES ||--o{ INVENTORY_TRANSACTIONS : "ledger"
  APPOINTMENTS ||--o{ CONVERSATIONS : "care relationship"
  CONVERSATIONS ||--o{ CHAT_MESSAGES : ""
  PROFILES ||--o{ NOTIFICATIONS : ""
  PROFILES ||--o| NOTIFICATION_PREFERENCES : ""
  PROFILES ||--o{ NOTIFICATION_OUTBOX : ""
  APPOINTMENTS ||--o| DOCTOR_REVIEWS : "verified review"
  DOCTOR_PROFILES ||--o{ DOCTOR_PROCEDURES : ""
  DOCTOR_PROCEDURES ||--o{ DOCTOR_OUTCOME_METRICS : ""
  MEDICAL_CONCERNS ||--o{ CONCERN_SPECIALIZATIONS : ""
  SPECIALIZATIONS ||--o{ CONCERN_SPECIALIZATIONS : ""
  PROFILES ||--o{ UPLOADED_DOCUMENTS : owns
  PROFILES ||--o{ AUDIT_LOGS : "actor"
```

Additions beyond the brief (to be confirmed in Phase 2):

- `app_settings` — admin-tunable matching weights and clinic policy values
  (cancellation window), so they are data rather than code.
- `contact_messages` — stores public contact form submissions.
- `inventory_stock` view — current stock computed from the transaction ledger.

## 4. Development roadmap

| Phase | Scope | Deliverable | Status |
|---|---|---|---|
| 1 Foundation | Next.js, TS, Tailwind v4, design tokens, UI kit, public pages, portal shells, error/loading states, unit-test harness | Working public MediCore interface | **In progress → see DEVELOPMENT_STATUS.md** |
| 2 Supabase | CLI, migrations, enums, all tables, RLS, helper functions, storage buckets, auth (email verify, reset, roles), `proxy.ts`, RLS tests | Working, secured backend | Next |
| 3 Doctor data | Deterministic generator, 100 demo doctors, specialties, qualifications, clinics, availability, verification report | Database-driven directory | |
| 4 Patient portal | Registration, dashboard, profile, booking RPC, records, billing, notifications | | |
| 5 Doctor portal | Application + approval, calendar, consultations, prescriptions, availability | | |
| 6 Discovery & matching | Search/filter/sort, concern mapping, weighted scoring, explanations, emergency flow, optional LLM | | |
| 7 Communications | Realtime private chat, unread counts, outbox, email + SMS adapters | | |
| 8 Administrator | Analytics (Recharts on aggregates), doctors, patients, inventory ledger, billing, reports, audit | | |
| 9 Testing & hardening | Vitest, Playwright, RLS/security suite, a11y, responsive | | |
| 10 Deployment | Supabase cloud + Vercel, redirect URLs, production verification checklist | | |

## 5. Folder structure

```
src/
  app/
    (public)/            landing, about, services, find-doctor, doctors/[id], contact, privacy, terms
    (auth)/              login, register, register/doctor, forgot-password
    patient/             layout + dashboard, appointments, records, prescriptions, invoices, notifications, messages, profile
    doctor/              layout + dashboard, appointments, patients, consultations, prescriptions, availability, messages, profile
    admin/               layout + dashboard, doctors, patients, appointments, inventory, billing, analytics, reports, settings
    api/                 route handlers (documents, notifications worker, ai-match) — Phase 2+
  components/
    ui/                  primitives
    brand/               Logo, PulseBackdrop (full-width ECG canvas)
    layout/              SiteHeader, SiteFooter, PortalShell
    shared/              EmptyState, PageHeader, notices
    patient/ doctor/ admin/
  lib/
    supabase/ auth/ validation/ security/ pdf/ notifications/ matching/ database/ catalog/
  services/              appointments, doctors, patients, inventory, billing, messaging
  types/  hooks/
supabase/
  migrations/  seed.sql  config.toml
scripts/
  seed-demo-doctors.ts  verify-demo-data.ts
tests/
  unit/  integration/  e2e/  security/
docs/
```

## 6. Environment variables

See [`.env.example`](../.env.example). Summary:

| Variable | Exposure | Needed from | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | browser | Phase 1 | Canonical URL, auth redirects |
| `NEXT_PUBLIC_SUPABASE_URL` | browser | Phase 2 | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser | Phase 2 | `sb_publishable_…` key, safe with RLS |
| `SUPABASE_SECRET_KEY` | **server only** | Phase 2 | `sb_secret_…` key for outbox worker, PDF storage, seeding |
| `CRON_SECRET` | **server only** | Phase 7 | Protects the outbox worker endpoint |
| `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM` | **server only** | Phase 7 | Transactional email (Resend) |
| `SMS_PROVIDER_API_KEY`, `SMS_SENDER_ID` | **server only** | Phase 7 | SMS provider (to be chosen) |
| `AI_PROVIDER_API_KEY` | **server only** | Phase 6 (optional) | LLM concern classifier; deterministic engine works without it |

`PAYMENT_PROVIDER_API_KEY` is intentionally **not** listed: payments are recorded manually by
staff. A gateway is added only when one is chosen, so the app never pretends a payment happened.
