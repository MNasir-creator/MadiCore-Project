/**
 * Verifies the synthetic doctor seed against the brief.
 *   SUPABASE_SECRET_KEY=... NEXT_PUBLIC_SUPABASE_URL=... npm run verify:demo
 * The same checks exist in SQL: `select * from private.verify_demo_data();` (SQL editor).
 * Exit code 1 if any check fails.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (server-only secret).");
  process.exit(2);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const EXPECTED: Record<string, number> = {
  "United States": 18,
  Canada: 14,
  "United Kingdom": 15,
  Germany: 13,
  Australia: 12,
  Pakistan: 18,
  Singapore: 5,
  Netherlands: 5,
};
const ILLUSTRATIVE = "Illustrative demonstration data — not actual clinical outcomes.";

async function all<T>(table: string, columns: string): Promise<T[]> {
  const { data, error } = await db.from(table).select(columns).range(0, 9999);
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T[];
}

type Doctor = {
  id: string;
  seed_key: string;
  is_demo: boolean;
  user_id: string | null;
  verification_status: string;
  training_country: string;
};
const doctors = (
  await all<Doctor>("doctor_profiles", "id, seed_key, is_demo, user_id, verification_status, training_country")
).filter((d) => d.is_demo);
const ids = new Set(doctors.map((d) => d.id));
const specs = (
  await all<{ doctor_id: string; is_primary: boolean; specialization_id: string }>(
    "doctor_specializations",
    "doctor_id, is_primary, specialization_id",
  )
).filter((s) => ids.has(s.doctor_id));
const avail = (await all<{ doctor_id: string }>("doctor_availability", "doctor_id")).filter((a) =>
  ids.has(a.doctor_id),
);
const directory = (
  await all<{ doctor_id: string; is_demo: boolean; is_verified: boolean; publication_status: string }>(
    "doctor_directory_profiles",
    "doctor_id, is_demo, is_verified, publication_status",
  )
).filter((d) => ids.has(d.doctor_id));
const procs = (await all<{ id: string; doctor_id: string }>("doctor_procedures", "id, doctor_id")).filter((p) =>
  ids.has(p.doctor_id),
);
const procIds = new Set(procs.map((p) => p.id));
const metrics = (
  await all<{ procedure_id: string; is_demo: boolean; verification_status: string; source_description: string }>(
    "doctor_outcome_metrics",
    "procedure_id, is_demo, verification_status, source_description",
  )
).filter((m) => procIds.has(m.procedure_id));

const byCountry = doctors.reduce<Record<string, number>>(
  (acc, d) => ((acc[d.training_country] = (acc[d.training_country] ?? 0) + 1), acc),
  {},
);
const primaryCounts = Object.values(
  specs
    .filter((s) => s.is_primary)
    .reduce<Record<string, number>>((a, s) => ((a[s.specialization_id] = (a[s.specialization_id] ?? 0) + 1), a), {}),
);

const checks: [string, boolean, string][] = [
  ["total demo doctors = 100", doctors.length === 100, String(doctors.length)],
  ["unique seed identifiers = 100", new Set(doctors.map((d) => d.seed_key)).size === 100, ""],
  [
    "every doctor has a primary specialization",
    doctors.every((d) => specs.some((s) => s.doctor_id === d.id && s.is_primary)),
    `${specs.length} links`,
  ],
  [
    "20 specialties, 5 doctors each",
    primaryCounts.length === 20 && primaryCounts.every((c) => c === 5),
    `${primaryCounts.length} specialties`,
  ],
  [
    "every demo doctor marked synthetic",
    doctors.every((d) => d.verification_status === "demo" && /^demo-doctor-\d{3}$/.test(d.seed_key)),
    "",
  ],
  [
    "country distribution matches plan",
    Object.entries(EXPECTED).every(([c, n]) => byCountry[c] === n),
    JSON.stringify(byCountry),
  ],
  [
    "every doctor has availability",
    doctors.every((d) => avail.some((a) => a.doctor_id === d.id)),
    `${avail.length} sessions`,
  ],
  ["no synthetic doctor linked to a login", doctors.every((d) => d.user_id === null), ""],
  [
    "directory rows published, demo, never verified",
    directory.length === 100 &&
      directory.every((d) => d.is_demo && !d.is_verified && d.publication_status === "published"),
    `${directory.length} rows`,
  ],
  [
    "demo statistics labelled illustrative",
    metrics.length > 0 &&
      metrics.every((m) => m.is_demo && m.verification_status === "demo" && m.source_description === ILLUSTRATIVE),
    `${metrics.length} metrics`,
  ],
];

let failed = 0;
for (const [name, ok, detail] of checks) {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
