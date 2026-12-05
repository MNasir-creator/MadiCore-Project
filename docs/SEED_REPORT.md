# Synthetic doctor seed report

_Generated 2026-12-05 against the cloud project `medicore`. Seed `20261205`._

All 100 doctors are **synthetic demonstration profiles. None is a real healthcare professional.**
Institutions are fictional (every name contains "Demonstration"), qualifications are labelled
"(illustrative)", and every rating and outcome figure is labelled illustrative.

## How the seed works

| Step | Command / object |
|---|---|
| Generate (deterministic) | `npm run seed:demo` → writes `supabase/seed.sql` (identical output on every run) |
| Apply | run `supabase/seed.sql` in the SQL editor, or `npx supabase db reset` locally |
| Upsert logic | `private.seed_demo_doctors(jsonb)`, keyed by `seed_key` (`demo-doctor-001`…`100`); only touches demo keys |
| Verify (SQL) | `select * from private.verify_demo_data();` |
| Verify (script) | `npm run verify:demo` (needs `SUPABASE_SECRET_KEY` locally) |

## Verification results

| Check | Result | Detail |
|---|---|---|
| Total demo doctors = 100 | ✅ | 100 |
| Unique seed identifiers = 100 | ✅ | 100 |
| Every doctor has a primary specialization | ✅ | 112 specialty links (12 doctors also list General Medicine or Nephrology) |
| All 20 specialties represented, 5 each | ✅ | 20 |
| Every demo doctor marked synthetic | ✅ | `is_demo`, `verification_status = demo` |
| Country distribution | ✅ | US 18, Canada 14, UK 15, Germany 13, Australia 12, Pakistan 18, Singapore 5, Netherlands 5 |
| Every doctor has availability | ✅ | 431 weekly sessions |
| In-person sessions only at Islamabad / Rawalpindi demo clinics | ✅ | |
| No synthetic doctor has a login or doctor role | ✅ | 0 linked |
| Directory: published, labelled demo, never "verified" | ✅ | 100 rows |
| Qualifications labelled illustrative, fictional institutions | ✅ | 237 qualifications |
| Outcome statistics labelled illustrative | ✅ | 81 metrics |
| Database content equals generator output | ✅ | md5 of all biographies `8e1ec3cc…` and qualifications `7b40a0b5…` match |
| Re-running the seed creates no duplicates | ✅ | counts unchanged after reseed |

## What the data looks like

- Fees from Rs 2,000 to Rs 7,500 (rounded to Rs 500), driven by specialty tier and experience.
- 3–32 years' experience; titles from Associate Specialist to Senior Consultant.
- Consultation types: 78 offer both, 17 are in-clinic only (mostly surgeons), 5 are online-only.
- Weekly sessions Monday–Saturday in Pakistan Standard Time, 15–30 minute slots.
- Illustrative ratings 3.6–4.9 with 8–448 illustrative reviews. These are stored separately
  from verified patient reviews (`doctor_reviews`), which start at zero.
- Procedures only for procedural specialties, each with a reporting period (2024–2025), an
  outcome definition, a case count and the illustrative-data source label.
