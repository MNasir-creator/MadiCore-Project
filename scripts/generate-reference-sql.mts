/**
 * Generates the reference-data section of a migration from src/lib/catalog so the app and the
 * database share one source of truth. Usage: node scripts/generate-reference-sql.mts > out.sql
 */
import { SPECIALIZATIONS } from "../src/lib/catalog/specializations.ts";
import { CONCERNS } from "../src/lib/catalog/concerns.ts";
import { DEMO_CLINICS } from "../src/lib/catalog/clinics.ts";

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const out: string[] = [];

out.push("insert into public.specializations (slug, name, description) values");
out.push(SPECIALIZATIONS.map((s) => `  (${q(s.slug)}, ${q(s.name)}, ${q(s.description)})`).join(",\n"));
out.push("on conflict (slug) do update set name = excluded.name, description = excluded.description;\n");

out.push("insert into public.medical_concerns (slug, concern_name, keywords) values");
out.push(
  CONCERNS.map((c) => `  (${q(c.slug)}, ${q(c.label)}, array[${c.keywords.map(q).join(", ")}]::text[])`).join(",\n"),
);
out.push("on conflict (slug) do update set concern_name = excluded.concern_name, keywords = excluded.keywords;\n");

out.push("insert into public.concern_specializations (concern_id, specialization_id, relevance_weight)");
out.push("select c.id, s.id, v.weight from (values");
const rows: string[] = [];
for (const c of CONCERNS)
  for (const [slug, w] of Object.entries(c.specialties)) rows.push(`  (${q(c.slug)}, ${q(slug)}, ${w})`);
out.push(rows.join(",\n"));
out.push(") as v(concern_slug, spec_slug, weight)");
out.push("join public.medical_concerns c on c.slug = v.concern_slug");
out.push("join public.specializations s on s.slug = v.spec_slug");
out.push("on conflict (concern_id, specialization_id) do update set relevance_weight = excluded.relevance_weight;\n");

out.push("insert into public.clinic_locations (slug, name, city, area, is_demo) values");
out.push(DEMO_CLINICS.map((c) => `  (${q(c.slug)}, ${q(c.name)}, ${q(c.city)}, ${q(c.area)}, true)`).join(",\n"));
out.push("on conflict (slug) do update set name = excluded.name, area = excluded.area;");

console.log(out.join("\n"));
