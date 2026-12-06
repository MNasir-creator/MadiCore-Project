# MediCore — Project Report

**Healthcare, connected.** A healthcare management web platform for a community clinic in
Islamabad and Rawalpindi, with separate spaces for patients, doctors and clinic staff.

- Live site: https://madicoreproject.vercel.app
- Source: https://github.com/MNasir-creator/MadiCore-Project
- Status: **MVP complete** (December 2026). Academic ICT project; not a certified medical system.

---

## 1. The problem

A community clinic usually runs on phone calls, paper registers and memory. Patients don't know which
specialist to see or when a doctor is free; doctors re-ask the same history at every visit; the front
desk can't see who owes what; the pharmacy finds out a medicine has run out when a patient asks for it.

MediCore puts those pieces in one place, with each person seeing only what they need.

## 2. What it does

### Patients
- **Find a doctor** by name, specialty, city, visit type, day, or the country they trained in.
- **Get matched**: tap a problem (for example *Joint pain* or *Mood, stress and sleep*) or describe it in
  their own words, and get a ranked shortlist with a score out of 100 and the reasons behind it.
- **Book without an account**: a name and mobile number are enough. A login can be added later to keep
  the history.
- Reschedule or cancel up to 24 hours before; see invoices, consultation summaries and prescriptions
  (PDF download); private chat with their doctor; in-app and email notifications.
- Emergency guidance everywhere: *Chest pain, trouble breathing or heavy bleeding? Call 1122.*

### Doctors
- Apply online with licence details and a credential document; an administrator verifies and approves.
- Today's schedule, calendar (day, week, month), confirm / check in / complete / did not attend.
- Patient chart with allergies highlighted, consultation notes (private notes stay with doctors).
- Prescriptions: pick medicines from the clinic list (with "available at the clinic pharmacy"),
  finalise (locked afterwards), PDF, withdraw with a reason if needed.
- Weekly hours, days off, public profile, and chat with their patients.

### Clinic staff
- **Administrator**: everything below, plus doctor verification, staff roles, matching weights,
  analytics, CSV reports and the audit log.
- **Reception**: patients, the clinic-wide appointment schedule, billing (record payments in cash,
  card, bank transfer or JazzCash/Easypaisa).
- **Pharmacist**: stock by batch and expiry, dispensing (earliest expiry first), low-stock and expiry
  alerts, purchase orders (reorder, place with a supplier, receive into stock).

## 3. How it is built

| Layer | Choice | Why |
|---|---|---|
| Web app | Next.js 16 (App Router), TypeScript, Tailwind CSS v4 | Fast pages, server-side rendering, one codebase for all portals |
| Database & login | Supabase (PostgreSQL, Auth, Storage, Realtime) | Row-level security enforces privacy in the database itself |
| Hosting | Vercel | Automatic deploys from GitHub; daily scheduled job |
| Email | Gmail SMTP via the app's own delivery worker | Free for a project of this size |

Size: about 20,000 lines of application code, 48 pages, 7 API routes, 18 database migrations,
40 tables.

### Design decisions worth explaining
- **Privacy in the database, not just the screen.** Every table has row-level security. A patient can
  only ever read their own rows; a doctor only patients who booked with them; reception sees contact
  and billing details but never clinical notes; admins can't read chats. A bug in a page can't leak
  data because the database refuses the query.
- **No double booking, by construction.** A database constraint makes overlapping appointments for
  the same doctor impossible, even if two people press *Book* at the same moment.
- **Stock can't drift.** There is no "quantity" field to get wrong: stock is the sum of an append-only
  ledger of deliveries, dispenses and adjustments, and a trigger refuses anything that would go below
  zero.
- **Money is worked out by the database.** Invoice totals and payment status are recalculated from the
  items and payments, so the screen can't show a wrong balance.
- **Explainable matching, not a black box.** Doctors are scored on six factors (specialty fit 40%,
  qualifications 20%, experience 15%, availability 10%, feedback 10%, location 5%), weights the clinic
  can change. Every recommendation shows its reasons. The project owner chose rule-based matching
  over an AI service.
- **Emails never contain medical details** — only what happened and a link back to the portal.
- **Everything sensitive is audited**: approvals, payments, reversals, prescription downloads,
  record views, role changes.

## 4. Honest data

The live site contains **100 synthetic doctors**, clearly labelled *"Synthetic demonstration
profile — not a real healthcare professional"*, so the directory and matching can be demonstrated.
Their ratings, qualifications and outcome figures are labelled *illustrative*. The pharmacy starts
with **35 common medicines as sample stock** (quantities and prices are sample figures, marked
"Sample stock"). Real doctors who apply and are approved appear alongside them without labels.

## 5. Testing

| Kind | What | Result |
|---|---|---|
| Unit tests (Vitest) | validation, matching scores, CSV safety, email templates, PDF, formatting | **121 pass** |
| Database security tests | 8 suites run against the real database inside a rolled-back transaction: every role trying what it should and shouldn't be able to do | **252 checks pass** |
| Browser tests (Playwright) | sign-up and login, booking, full doctor workflow, live chat between two browsers, admin/reception/pharmacy | **117 checks pass** |
| Live site (production) | every public page, every signed-in screen for patient, doctor and admin, guest booking, security headers; no server errors in the Vercel logs | **26/26 and 13/13 pass** |

Bugs found by testing and fixed before release include: one patient being able to cancel another's
appointment (a NULL in a permission check), a login form that could put the password in the URL if
submitted before the page loaded, and anonymous visitors being unable to see the public directory.

## 6. Limitations and future work

- **Security hardening was skipped** for the MVP (owner decision): no two-step sign-in, CAPTCHA or
  rate limiting beyond Supabase's defaults. Row-level security, role checks, audit logging and
  security headers are in place.
- **SMS** is built but switched off (Twilio's free trial can't message patients; paid texts cost about
  Rs 90–130 each).
- **Online consultations** show honest instructions; there is no video-call integration yet.
- **Payments** are recorded at the desk; there is no online payment.
- Clinic locations are demo locations; real addresses would be added before use.
- **Not a certified medical system.** A real deployment would need a review of Pakistani law,
  Islamabad Healthcare Regulatory Authority requirements and data-hosting rules.

## 7. Demo script (10 minutes)

1. **Home page** — the live heartbeat, today's doctor count, the emergency line. Tap a problem tile.
2. **Get matched** — show a score breakdown: why this doctor is first.
3. **Book without an account** on a doctor page (name + mobile), then *Create my login* from the banner.
4. **Doctor portal** (doctor account) — confirm the booking, write a consultation, write a prescription
   picking a medicine from the clinic list, finalise, open the PDF.
5. **Patient portal** — the prescription and consultation summary appear; send the doctor a message
   and watch it arrive live in the doctor's window.
6. **Admin** — dashboard alerts, Inventory → *Reorder* a low-stock medicine → place and receive the
   order; Billing → record a payment; Analytics; Settings → audit log.

## 8. Repository guide

| Path | Contents |
|---|---|
| `src/app` | pages: public site, `patient`, `doctor`, `admin`, API routes |
| `src/components`, `src/lib`, `src/services` | UI components, shared logic, data access |
| `supabase/migrations` | the whole database, in order |
| `tests/` | unit, database security and browser tests |
| `docs/` | architecture, database schema, setup guide, design system, this report |
| `DEVELOPMENT_STATUS.md` | phase-by-phase log of what was built and tested |
