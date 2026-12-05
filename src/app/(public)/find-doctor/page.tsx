import type { Metadata } from "next";
import { Suspense } from "react";
import Form from "next/form";
import { connection } from "next/server";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConcernSearch } from "@/components/shared/concern-search";
import { EmptyState } from "@/components/shared/empty-state";
import { EmergencyNotice } from "@/components/shared/notices";
import { concernBySlug } from "@/lib/catalog/concerns";
import { SPECIALIZATIONS, specializationBySlug } from "@/lib/catalog/specializations";
import { detectEmergency } from "@/lib/matching/emergency";
import { matchConcerns, suggestSpecialties } from "@/lib/matching/concern-match";
import { siteConfig } from "@/lib/site";
import { DoctorCard } from "@/components/doctors/doctor-card";
import { FiltersPanel } from "@/components/doctors/filters-panel";
import { DemoNotice } from "@/components/shared/notices";
import { clinicToday, dayOfWeek } from "@/lib/format";
import { COUNTRY_PLAN } from "@/lib/demo/catalog";
import { searchDirectory, type ConsultationType, type DirectorySort } from "@/services/doctors/directory";

export const metadata: Metadata = {
  title: "Find a doctor",
  description: "Search MediCore doctors in Islamabad and Rawalpindi by specialty, health concern and visit type.",
};

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
/** Countries in the directory, with Pakistan last so "trained abroad" reads naturally. */
const TRAINING_COUNTRIES = [...COUNTRY_PLAN.map((c) => c.country)].sort((a, b) =>
  a === "Pakistan" ? 1 : b === "Pakistan" ? -1 : a.localeCompare(b),
);
const trainedFilter = (v: string | string[] | undefined) =>
  all(v).filter((c) => (TRAINING_COUNTRIES as string[]).includes(c));

export default function FindDoctorPage({ searchParams }: PageProps<"/find-doctor">) {
  return (
    <>
      <div className="border-b border-apricot-200 bg-apricot-100">
        <div className="container-page py-12 md:py-14">
          <h1 className="max-w-3xl text-3xl font-bold md:text-4xl">Find the right doctor for your healthcare needs</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-600">
            Search by name or specialty, or describe a concern and we&apos;ll suggest the kind of specialist to see.
          </p>
          <Suspense fallback={<SearchSkeleton />}>
            <ConcernSearchWithParams searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[17rem_1fr]">
        <Suspense fallback={<FiltersSkeleton />}>
          <Filters searchParams={searchParams} />
        </Suspense>
        <div className="min-w-0">
          <Suspense fallback={<div className="h-40 animate-pulse rounded-panel bg-apricot-50" />}>
            <Results searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function ConcernSearchWithParams({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  return <ConcernSearch className="mt-8" defaultValue={first(sp.q)} activeConcern={first(sp.concern)} />;
}

function FiltersSkeleton() {
  return <div className="h-96 animate-pulse rounded-panel bg-apricot-50" />;
}

async function Filters({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const trained = trainedFilter(sp.trained);
  const activeCount =
    ["name", "specialty", "city", "mode", "date"].filter((k) => first(sp[k])).length + (trained.length ? 1 : 0);
  return (
    <FiltersPanel activeCount={activeCount}>
      <Form action="/find-doctor" className="mt-4 grid gap-4">
        {sp.q ? <input type="hidden" name="q" value={first(sp.q)} /> : null}
        {sp.concern ? <input type="hidden" name="concern" value={first(sp.concern)} /> : null}
        <div className="grid gap-1.5">
          <Label htmlFor="f-name">Doctor name</Label>
          <Input id="f-name" name="name" defaultValue={first(sp.name)} autoComplete="off" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="f-specialty">Specialty</Label>
          <NativeSelect id="f-specialty" name="specialty" defaultValue={first(sp.specialty)}>
            <option value="">Any specialty</option>
            {SPECIALIZATIONS.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="f-city">Location</Label>
          <NativeSelect id="f-city" name="city" defaultValue={first(sp.city)}>
            <option value="">Islamabad or Rawalpindi</option>
            {siteConfig.cities.map((c) => (
              <option key={c} value={c.toLowerCase()}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-semibold">Visit type</legend>
          {[
            ["", "Any"],
            ["in_person", "In the clinic"],
            ["online", "Online"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2.5 text-[0.95rem]">
              <input
                type="radio"
                name="mode"
                value={value}
                defaultChecked={first(sp.mode) === value}
                className="size-4 accent-teal-600"
              />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-semibold">Trained in</legend>
          <Link
            href={`/find-doctor?${new URLSearchParams([
              ...(sp.specialty ? [["specialty", first(sp.specialty)]] : []),
              ...(sp.q ? [["q", first(sp.q)]] : []),
              ...TRAINING_COUNTRIES.filter((c) => c !== "Pakistan").map((c) => ["trained", c]),
            ])}`}
            className="mb-1 text-sm font-semibold text-teal-700 hover:underline"
          >
            Trained outside Pakistan
          </Link>
          {TRAINING_COUNTRIES.map((c) => (
            <label key={c} className="flex items-center gap-2.5 text-[0.95rem]">
              <input
                type="checkbox"
                name="trained"
                value={c}
                defaultChecked={trained.includes(c)}
                className="size-4 accent-teal-600"
              />
              {c}
            </label>
          ))}
          <p className="text-xs text-ink-600">Leave all unticked for any country.</p>
        </fieldset>
        <div className="grid gap-1.5">
          <Label htmlFor="f-date">Available on</Label>
          <Input id="f-date" name="date" type="date" defaultValue={first(sp.date)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="f-sort">Sort by</Label>
          <NativeSelect id="f-sort" name="sort" defaultValue={first(sp.sort) || "match"}>
            <option value="match">Best specialty match</option>
            <option value="rating">Highest verified rating</option>
            <option value="experience">Most experienced</option>
            <option value="fee">Lowest fee</option>
            <option value="availability">Earliest availability</option>
          </NativeSelect>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">
            Apply filters
          </Button>
          <Button asChild variant="ghost">
            <Link href="/find-doctor">Clear</Link>
          </Button>
        </div>
      </Form>
    </FiltersPanel>
  );
}

async function Results({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const q = first(sp.q).slice(0, 300);
  const concernSlug = first(sp.concern);
  const specialtySlug = first(sp.specialty);

  const emergency = detectEmergency(q);
  const concerns = concernSlug ? [concernBySlug.get(concernSlug)].filter((c) => c !== undefined) : matchConcerns(q);
  const suggestions = suggestSpecialties(concerns);
  const specialty = specializationBySlug.get(specialtySlug);

  return (
    <div className="grid gap-6">
      {emergency ? <EmergencyNotice /> : null}

      {suggestions.length > 0 ? (
        <section aria-labelledby="suggest-heading" className="rounded-panel border border-teal-100 bg-teal-50 p-5">
          <h2 id="suggest-heading" className="text-lg font-bold">
            Specialists who usually help with {concerns.map((c) => c.label.toLowerCase()).join(" and ")}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={s.specialization.slug}>
                <Link
                  href={`/find-doctor?specialty=${s.specialization.slug}`}
                  className="inline-flex items-center gap-2 rounded-full bg-paper px-3.5 py-1.5 text-sm font-semibold text-teal-700 shadow-panel hover:underline"
                >
                  {s.specialization.name}
                  <span className="text-xs font-normal text-ink-600">
                    {s.relevance >= 1 ? "main match" : s.relevance >= 0.5 ? "also relevant" : "sometimes"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex gap-2 text-sm text-ink-600">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            This suggestion is based on keywords, not a medical assessment. A doctor will advise you properly.
          </p>
          <Link
            href={`/match?${new URLSearchParams(concernSlug ? { concern: concernSlug } : { q }).toString()}`}
            className="mt-3 inline-block text-sm font-semibold text-sun-700 hover:underline"
          >
            Get a ranked shortlist with reasons →
          </Link>
        </section>
      ) : q && !emergency ? (
        <p className="rounded-control bg-apricot-50 px-4 py-3 text-sm text-ink-600">
          We couldn&apos;t match &ldquo;{q}&rdquo; to a specialty. Try different words, or start with General Medicine.
        </p>
      ) : null}

      <DirectoryResults
        params={sp}
        specialties={specialty ? [specialty.slug] : suggestions.map((x) => x.specialization.slug)}
        heading={
          specialty ? `${specialty.name} doctors` : suggestions.length > 0 ? "Doctors for this concern" : "All doctors"
        }
      />

      <section aria-labelledby="browse-heading">
        <h2 id="browse-heading" className="text-lg font-bold">
          Browse by specialty
        </h2>
        <ul className="mt-3 grid gap-x-6 sm:grid-cols-2 xl:grid-cols-3">
          {SPECIALIZATIONS.map((s) => (
            <li key={s.slug} className="border-b border-line">
              <Link href={`/find-doctor?specialty=${s.slug}`} className="group block py-3">
                <span className="font-semibold group-hover:text-teal-600">{s.name}</span>
                <span className="mt-0.5 block text-sm text-ink-600">{s.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const SORTS: DirectorySort[] = ["match", "rating", "experience", "fee", "availability"];

async function DirectoryResults({
  params,
  specialties,
  heading,
}: {
  params: SearchParams;
  specialties: string[];
  heading: string;
}) {
  const date = first(params.date);
  const mode = first(params.mode);
  const sort = first(params.sort) as DirectorySort;
  const page = Math.max(1, Number.parseInt(first(params.page) || "1", 10) || 1);
  const city = first(params.city);

  const { doctors, total, pageSize } = await searchDirectory({
    query: first(params.name).trim().slice(0, 80) || undefined,
    specialties,
    city: city === "islamabad" ? "Islamabad" : city === "rawalpindi" ? "Rawalpindi" : undefined,
    mode: mode === "in_person" || mode === "online" ? (mode as ConsultationType) : undefined,
    day: /^\d{4}-\d{2}-\d{2}$/.test(date) ? dayOfWeek(date) : undefined,
    sort: SORTS.includes(sort) ? sort : "match",
    page,
    trainedIn: trainedFilter(params.trained),
  });
  await connection(); // "today" depends on the request time, so this part is never prerendered
  const today = clinicToday();
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const pageHref = (n: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (k === "page") continue;
      if (k === "trained") for (const c of all(v)) q.append(k, c);
      else if (first(v)) q.set(k, first(v));
    }
    if (n > 1) q.set("page", String(n));
    const qs = q.toString();
    return qs ? `/find-doctor?${qs}` : "/find-doctor";
  };

  return (
    <section aria-labelledby="results-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="results-heading" className="text-lg font-bold">
          {heading}
        </h2>
        <p className="text-sm text-ink-600" aria-live="polite">
          {total === 0 ? "No matches" : `${total} ${total === 1 ? "doctor" : "doctors"}`}
        </p>
      </div>
      <DemoNotice className="mt-3">
        These profiles are synthetic demonstration data for an academic project. They are not real healthcare
        professionals, and ratings and outcome figures are illustrative.
      </DemoNotice>

      {doctors.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={SearchX}
          title="No doctors match these filters"
          description="Try another day or visit type, or clear the filters to see every doctor."
          action={
            <Button asChild variant="outline">
              <Link href="/find-doctor">Clear filters</Link>
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {doctors.map((d) => (
            <DoctorCard key={d.doctor_id} doctor={d} today={today} />
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <nav aria-label="Result pages" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page - 1)}>
                <ChevronLeft aria-hidden="true" /> Previous
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <p className="text-sm text-ink-600">
            Page {page} of {pages}
          </p>
          {page < pages ? (
            <Button asChild variant="outline">
              <Link href={pageHref(page + 1)}>
                Next <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </section>
  );
}

/** Non-interactive placeholder, so nothing typed before the real search box streams in is lost. */
function SearchSkeleton() {
  return (
    <div aria-hidden="true" className="mt-8">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="h-13 rounded-control border border-line bg-paper sm:flex-1" />
        <div className="h-13 w-40 rounded-control bg-teal-600/70" />
      </div>
      <div className="mt-4 h-9 w-2/3 rounded-full bg-paper/70" />
    </div>
  );
}
