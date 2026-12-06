# Development status

Legend: ✅ implemented and tested · 🟡 simulated or interface only · ⏳ pending

_Last updated: 2026-12-06 — MVP complete (Phase 10)._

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

## Phase 3 — 100 synthetic doctors ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Deterministic generator (`src/lib/demo/`) | ✅ | Fixed seed; identical output every run |
| `npm run seed:demo` → `supabase/seed.sql` | ✅ | Compact payload expanded by `private.seed_demo_doctors()` |
| Idempotent upsert by `seed_key` | ✅ | Reseed leaves counts unchanged |
| 100 doctors in the cloud database | ✅ | Country plan, 20 specialties × 5, Islamabad/Rawalpindi demo clinics |
| Verification (SQL function + `npm run verify:demo`) | ✅ | 12/12 checks pass, see docs/SEED_REPORT.md |
| Public read functions `search_doctors`, `get_doctor_profile` | ✅ | SECURITY INVOKER, so RLS limits visitors to published profiles |
| Find-a-doctor results from the database | ✅ | Filters, concern → specialty search, sorting, pagination |
| Doctor detail pages | ✅ | Bio, qualifications, weekly schedule, procedures with illustrative labels, reviews |
| Demo labelling everywhere | ✅ | Card badge, page notice, illustrative rating and outcome labels |
| Booking button | ✅ | Live since Phase 4 |

### Tests performed

- Generator unit tests: determinism, counts, distribution, labels, bounds (9 tests; 62 total pass).
- Database verification: 12/12 checks, fingerprints of database content equal the generator output.
- Anonymous-visitor checks on the search functions (filters, name search, sorting).
- Browser check of directory, filters, empty state, profile, mobile layout: no page errors.

### Known limitations

- "Next available" on directory cards uses the weekly pattern; the booking panel shows real free slots (minus bookings and time off)
  since Phase 4.
- A missing doctor page shows the not-found screen but returns HTTP 200, because the page streams
  before the lookup finishes.

## Phase 4 — Patient portal and booking ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| `get_available_slots` | ✅ | Weekly pattern minus bookings and time off, in Asia/Karachi; returns times only |
| `book_appointment` (atomic) | ✅ | Slot must match the schedule; overlap constraint; 1 h lead; 60-day horizon; max 5 upcoming; no patient double booking |
| Invoice issued on booking | ✅ | Consultation fee as an invoice item; voided if cancelled unpaid |
| `cancel_appointment`, `reschedule_appointment` | ✅ | 24-hour patient window (setting `clinic.cancellation_window_hours`) |
| Notifications | ✅ | In-app + outbox rows (email/SMS by preference); payload holds IDs only |
| Demo bookings | ✅ | Auto-confirmed and labelled; real doctors' bookings start as pending |
| Slot picker on doctor pages | ✅ | Visit type, day, time, reason; sign-in prompt when signed out |
| My appointments, reschedule, cancel | ✅ | Online visits show honest joining instructions (no fake links) |
| Billing, notifications, records, prescriptions, profile pages | ✅ | Real data under RLS; empty states where nothing exists yet |
| Dashboard | ✅ | Upcoming visits, unread notifications, outstanding balance |
| Header shows "My portal" when signed in | ✅ | |

### Bugs found and fixed by testing

- **Security:** `cancel_appointment` let any patient cancel another patient's appointment
  (a NULL in the permission check). Fixed in migration `…145906`; covered by the booking suite.
- **Security:** a sign-in submitted before the page finished loading fell back to a GET request,
  putting the email and password in the URL. All forms now use POST and keep the submit button
  disabled until the page is interactive.
- Typing into the login or search box during loading could be lost (a placeholder form was
  swapped out). Fixed.
- `resolve_slot` failed on an ambiguous column name. Fixed in `…145759`.

### Tests performed

- `tests/security/booking.test.sql`: 28 checks pass (anonymous access, slot validity, double
  booking, other-patient isolation, reschedule, cancel, invoice voiding, 24 h window, outbox
  privacy).
- `tests/e2e/patient-booking.cjs`: 17/17 pass against the cloud database (sign-in redirect,
  booking, notification, invoice, dashboard, profile validation and persistence, reschedule,
  cancel, role isolation). Test data was removed afterwards.
- 73 unit tests pass; lint, typecheck and production build clean; no server or browser errors.

### Known limitations

- Payments are recorded by staff (Phase 8); there is no online payment.
- Email and SMS delivery workers arrive in Phase 7; messages are queued in the outbox until then.
- PDF downloads for prescriptions and invoices arrive with document generation.

## Phase 5 — Doctor portal and doctor verification ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Admin: doctor applications | ✅ | `/admin/doctors`: licence, qualifications, contact; approve, or reject with a reason the applicant sees. Admin role only (not receptionist/pharmacist) |
| Credential documents | ✅ | Opened through a 60-second signed link; each view is audit-logged |
| Admin: publish / hide approved doctors | ✅ | Shows whether opening hours are set; links to the public profile |
| Doctor dashboard | ✅ | Real counts: today's visits, pending requests, consultations this month, patients, draft prescriptions |
| Calendar (day, week, month) | ✅ | Status filters; confirm, check in, complete, did not attend, cancel with reason. Check-in/complete only from 30 min before the start (enforced in the database) |
| Patients list and chart | ✅ | Only patients with a booking; allergies highlighted; chart views are audit-logged |
| Consultation editor | ✅ | Diagnosis, notes, plan, follow-up. Patients see diagnosis and plan, never the private notes |
| Prescription editor | ✅ | Draft from a consultation, add/remove medicines, allergy banner, finalise (locked afterwards), delete draft |
| Prescription PDF | ✅ | `/api/prescriptions/[id]/pdf`; generated on request from the finalised record, RLS decides access, never cached, download audit-logged. Patients download from their portal |
| Availability and time off | ✅ | Weekly blocks per day/visit type/clinic, pause/resume, overlap check; whole-day time off with a warning about existing bookings |
| Doctor public profile | ✅ | Bio, languages, fee, visit types, special interest; verified fields read-only |
| Patients still see their doctor if the profile is hidden | ✅ | Migration `…152332` |

### Design decision

Prescription PDFs are **generated on request** rather than stored. A finalised prescription can't
change, so the PDF is always identical, and nothing extra sits in storage. Access is decided by the
same RLS policies as the prescription itself.

### Bugs found and fixed by testing

- The profile, consultation and prescription forms hid the "saved" message because the form still counted as
  changed; forms now take the saved values as their new starting point.
- The time in calendar cards wrapped onto two lines.

### Tests performed

- `tests/security/doctor-workflow.test.sql`: **27 checks pass** (admin approval, availability
  ownership, credential fields locked, unpublished doctors can't be booked or seen by visitors,
  confirm and early-completion rules, other doctors isolated, consultation and prescription
  privacy, finalising locks items, notification names no medicine).
- `tests/e2e/doctor-workflow.cjs`: **46/46 pass** against the cloud database (applicant → admin
  approval → hours → publication → patient booking → doctor confirms → consultation →
  prescription → patient PDF download; access checks for patients, doctors, admins and visitors).
  Test data was removed afterwards.
- 88 unit tests pass (15 new: availability, time off, consultation, prescription, profile, PDF);
  lint, typecheck and production build clean.

### Known limitations

- The two clinic locations are still the seeded **demo** locations. Real address and contact
  details are a clinic decision (admin settings arrive in Phase 8).
- Voiding and reissuing a finalised prescription needs an admin tool (Phase 8). The database
  already supports it.
- The app and its PDFs are English-only by decision (no Urdu text).
- Messages stay "not connected yet" until Phase 7.

## Phase 6 — Doctor matching ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Deterministic, explainable scoring (`src/lib/matching/score.ts`) | ✅ | Six factors, each 0–1 with a plain-English reason; weighted into a 0–100 score; deterministic tie-breaks |
| Weights 40/20/15/10/10/5 | ✅ | Specialty fit, qualifications, experience, availability, feedback, location |
| Weights configurable by the clinic | ✅ | Admin → Settings; validated in the database (`admin_set_matching_weights`), audit-logged with the previous value |
| Get matched page (`/match`) | ✅ | Concern or specialty, visit type, city, language, fee limit; top 6 with score ring, "why" summary and a full breakdown |
| Honest data labels | ✅ | Demo ratings, qualifications and experience are marked "illustrative demo data"; real doctors without 3+ verified reviews get a neutral feedback score |
| Safety | ✅ | Emergency warning on red-flag words; "not a diagnosis"; nothing typed is stored |
| Home page and Find a doctor link into matching | ✅ | "Get matched" in the main menu |
| Home hero redesign | ✅ | Full-width orange heartbeat behind the page |

### How each factor is scored

| Factor | Score |
|---|---|
| Specialty fit | Relevance of the doctor's specialty to the concern (1 main, 0.5 related, lower for "sometimes"); 0.5 for everyone if no concern given |
| Qualifications | 0.2 none listed, 0.45 basic degree only, then 0.7 / 0.9 / 1 for 1 / 2 / 3+ postgraduate qualifications |
| Experience | Years ÷ 25, capped at 1 |
| Availability | 1 − days to next open day ÷ 14; 0 if none in two weeks |
| Feedback | Verified average (3+ reviews); else illustrative demo rating (demo doctors only); else 0.5 |
| Location | 1 in the chosen city or online, 0.4 other city, 0.5 if not listed, 1 with no preference |

### Decision: rule-based only

The project owner chose to keep matching rule-based. No AI service is used and nothing is sent to one.

### Tests performed

- `tests/security/matching-settings.test.sql`: 12 checks pass (patients and visitors can't change
  weights, invalid weights rejected, audit entry with previous value).
- 103 unit tests pass (15 new for scoring); lint, typecheck and production build clean.
- Browser check of `/match`: results and breakdown, emergency warning, unmatched text, fee filter
  empty state, mobile layout; no page errors.

### Known limitations

- "Next open day" uses the weekly hours, not individual free slots (the booking panel shows real slots).
- Location uses the doctor's listed practice city; doctors can't yet set their own.

## Phase 7 — Messaging and notification delivery ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Private chat, patient ↔ doctor | ✅ | Only with a booking; demo doctors can't be messaged; admins have no access |
| Live updates | ✅ | Supabase Realtime; new messages and read receipts appear without reloading (RLS applies) |
| Attachments | ✅ | PDF/JPG/PNG up to 5 MB in the private `chat-attachments` bucket; opened by 60-second signed links; path checked in the database |
| Unread counts, read receipts, "New message" alerts | ✅ | One unread alert per conversation; alerts never include the message text |
| Email delivery | ✅ / 🟡 | SMTP (e.g. Gmail) sends straight after each action plus a daily catch-up (Vercel Cron). **Needs the SMTP variables in Vercel** — until then emails stay queued |
| SMS delivery | 🟡 | Twilio adapter built but switched off: Twilio's free trial can't send to patients, and paid texts cost about Rs 90–130 each. Patients see "Text messages: not available yet" |
| Retry and safety | ✅ | Atomic claiming (no double sends), 5 attempts with back-off, errors stored without addresses |
| Admin → Settings → Notification delivery | ✅ | Connected/not configured, queued/sent/failed counts, "Send queued messages now" |

### Tests performed

- `tests/security/messaging.test.sql`: **27 checks pass** (relationship required, no demo doctors,
  no spoofed senders, other patients and admins locked out, message text never in alerts, one alert
  per conversation, attachment paths, worker API closed to users, claim/back-off/retry/success).
- `tests/e2e/messaging.cjs`: **16/16 pass** with two live browsers (message and reply arrive
  without reloading, attachment upload and signed download, read receipt, validation, privacy,
  cron endpoint refuses callers without the secret).
- 113 unit tests pass (10 new: templates, phone numbers, delivery loop); lint, typecheck, build clean.
- Test data (accounts, chats, files) removed afterwards.

### Needs you

Add the SMTP and `CRON_SECRET` variables in Vercel (docs/SUPABASE_SETUP.md, "Sending appointment
and message emails"). Email sending then works without code changes.

## Phase 8 — Administration ✅

### Implemented

| Item | Status | Notes |
|---|---|---|
| Role-based admin portal | ✅ | Admin sees everything; reception sees patients, appointments, billing; pharmacist sees stock. Menu and every page check the role on the server; the database checks again |
| Dashboard | ✅ | Live counts, money, stock, alerts (applications, unconfirmed bookings, low stock, expiry) and charts; demo bookings counted separately |
| Patients | ✅ | Search by name, email or phone; bookings and balance; admin can suspend or reactivate. No clinical data for staff |
| Appointments | ✅ | Clinic-wide schedule (today, tomorrow, 7 days, all upcoming, last 7 days) with status filters; check in, complete, did not attend, cancel with reason |
| Billing | ✅ | Outstanding/paid/void filters and search; record payments (cash, card, bank transfer, JazzCash/Easypaisa) with overpayment protection; admin reverses payments and voids unpaid invoices; all audited |
| Inventory | ✅ | Medicines, suppliers, deliveries by batch and expiry, dispensing earliest-expiry-first, adjustments with reasons, expired write-off, low-stock and expiry views, movement history (append-only ledger) |
| Analytics | ✅ | 30 days / 90 days / 12 months: appointments, payments, registrations, specialties, visit types, most dispensed; every chart has a table view |
| Reports | ✅ | CSV exports (appointments, invoices, payments, stock) with formula-injection protection; each export audited |
| Settings | ✅ | Team (give or remove reception, pharmacy and admin roles by email; last admin protected), audit log viewer, matching weights, notification delivery |
| Doctors can withdraw a finalised prescription | ✅ | With a reason; patient notified; the PDF shows VOID |
| SMS option hidden from patients | ✅ | Until a provider is set up |

### Bugs found and fixed by testing

- Admin pages render alongside the layout's access check, so a non-staff user who opened
  `/admin/dashboard` triggered a (refused) database call before being redirected. Every admin page
  now checks access itself first.

### Tests performed

- `tests/security/admin-operations.test.sql`: **37 checks pass** (team roles, patients and
  pharmacists locked out of billing, reception locked out of stock and reversals, overpayment,
  reversal and void rules, audit entries, FEFO dispensing, no negative stock, expiry rules,
  write-off, role removal takes effect immediately).
- `tests/e2e/admin-operations.cjs`: **26/26 pass** with admin, reception, pharmacy and patient
  browsers (menus per role, refused pages, payments, reversal, analytics, CSV export, audit log,
  stock and FEFO dispensing). No server errors. Test data removed afterwards.
- 118 unit tests pass (CSV escaping, role menus); lint, typecheck and production build clean.

### Known limitations

- Clinic locations and contact details are still the demo ones (no screen to edit them yet).
- Invoices only come from bookings; there is no manual invoice for walk-in services yet.

## Update after Phase 8 — guest booking, training filter, design pass ✅

| Item | Status | Notes |
|---|---|---|
| Book without an account | ✅ / 🟡 | Name + Pakistani mobile, then book. Uses Supabase anonymous sign-in, so the booking is protected like any patient's. **Needs "Allow anonymous sign-ins" switched on in Supabase** |
| Guests can create a login later | ✅ | Banner in the patient portal and a *Create your login* form; bookings and history are kept |
| Guests can never become doctor applicants | ✅ | Enforced in the sign-up trigger |
| Sign-up without email confirmation | ✅ | If "Confirm email" is switched off in Supabase, new patients go straight to their portal and doctors to their application page |
| "Trained in" filter on Find a doctor | ✅ | Any combination of the 8 countries, plus a "Trained outside Pakistan" shortcut |
| Home hero | ✅ | Live strip (doctors seeing patients today or tomorrow, doctors offering online visits, booking without an account) and a clear emergency line with a tap-to-call 1122 |
| Booking panel | ✅ | Choose the time first, then who it's for; times no longer wrap |
| Charts | ✅ | No grow animation |
| Hero, second pass | ✅ | Smaller headline and text, a "What's bothering you?" search right in the hero, one staggered entrance on load (motion rules from `.claude/skills/animate`: transform/opacity only, strong ease-out, 60 ms steps, reduced motion respected), press feedback on buttons |
| Problem tiles | ✅ | 14 tappable problems with icons and everyday examples, plus an emergency tile that calls 1122; on the home page and on *Get matched* (compact once one is chosen, and it keeps visit type, city, language and fee) |

Tests: `tests/security/guest-access.test.sql` 10/10; unit tests for guest and login validation.

## Update — medicines, ordering, motion and header ✅

| Item | Status | Notes |
|---|---|---|
| Starter medicine list | ✅ | 35 common medicines (generic names) with one batch each; quantities and prices are **sample figures** (manufacturer "Sample stock", suppliers marked "(demo)", ledger reference `SAMPLE-STOCK`). Seven start below their reorder level and two expire within a month so the alerts show |
| Doctors pick medicines from the clinic list | ✅ | Suggestions while typing in the prescription form, with "available at the clinic pharmacy" or "not in stock" (doctors see availability only, never quantities or prices) |
| Reordering | ✅ | *Reorder* on every medicine (suggested quantity), one draft order collects them, *Place order* with a supplier, then *Receive into stock* per line with batch and expiry; the order closes when everything has arrived. Audited |
| Motion (animate skill) | ✅ | One-time scroll reveals on home sections, staggered problem tiles, menus that open from their button, status messages that fade in, a slight lift on doctor cards for mouse users, an underline on nav links. Reduced motion respected |
| Header | ✅ | Emergency 1122 call button, *Book a visit* as the main action, nav underline for the current page, a fine heartbeat-orange line under the header |

Tests: `tests/security/pharmacy-orders.test.sql` 17/17; browser check of the reorder → place → receive flow, reveals and menus.

## Decision: security hardening phase skipped

This is an MVP. The project owner chose to skip the planned security-hardening phase (MFA, CAPTCHA,
rate limiting, CSP). Row-level security, role checks, audit logging and the existing security
headers remain in place.

## Phase 10 — Final checks ✅

| Check | Result |
|---|---|
| Production deployment | Latest `main` live on Vercel (status Ready) |
| Public pages on the live site (`tests/e2e/live-smoke.cjs`) | **26/26**: every page 200, 404 for unknown pages, hero search, problem tiles, trained-in filter, guest booking offer, sign-in redirects, delivery endpoint locked, security headers, mobile menu, no browser errors |
| Signed-in screens on the live site (`tests/e2e/live-portals.cjs`) | **13/13**: guest booking with create-login banner; all 8 patient, 8 doctor and 9 admin screens; doctor hours; admin medicines and stock figures; no browser errors |
| Vercel runtime errors | None since 5 Dec (the one earlier `/find-doctor` error was fixed in Phase 4) |
| Supabase security advisor | Only expected notices: role-checked functions, guest (anonymous) accounts, and leaked-password protection (paid plan only) |
| Test data | All test accounts, guest bookings and test orders removed from the live database |
| Documentation | [`docs/PROJECT_REPORT.md`](./docs/PROJECT_REPORT.md) — summary, design decisions, testing, limitations and a 10-minute demo script |

### Totals

121 unit tests · 252 database security checks (8 suites) · 117 browser checks (5 suites) · 39 live-site checks.
