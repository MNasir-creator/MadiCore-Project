import type { Metadata } from "next";
import { Suspense } from "react";
import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { Info, Scale, SearchX, ShieldCheck, Sparkles } from "lucide-react";
import { MatchCard } from "@/components/doctors/match-card";
import { ConcernTiles } from "@/components/shared/concern-tiles";
import { EmptyState } from "@/components/shared/empty-state";
import { DemoNotice, EmergencyNotice } from "@/components/shared/notices";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { concernBySlug } from "@/lib/catalog/concerns";
import { SPECIALIZATIONS, specializationBySlug } from "@/lib/catalog/specializations";
import { clinicToday } from "@/lib/format";
import { matchConcerns, suggestSpecialties } from "@/lib/matching/concern-match";
import { detectEmergency } from "@/lib/matching/emergency";
import { FACTORS, FACTOR_LABELS } from "@/lib/matching/score";
import { getMatchingWeights, recommendDoctors } from "@/services/matching/recommend";

export const metadata: Metadata = {
  title: "Get matched with a doctor",
  description:
    "Describe your concern and preferences and MediCore recommends doctors, with a clear explanation of every recommendation.",
};

type SearchParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const LANGUAGES = ["English", "Urdu", "Punjabi", "Pashto", "Sindhi", "Saraiki"];
const FEES = [2000, 3000, 5000, 8000];

export default function MatchPage({ searchParams }: PageProps<"/match">) {
  return (
    <>
      <div className="relative overflow-hidden border-b border-sun-100 bg-[radial-gradient(ellipse_80%_90%_at_80%_0%,var(--color-sun-50),transparent_70%),linear-gradient(to_bottom,var(--color-paper),var(--color-apricot-50))]">
        <div aria-hidden="true" className="absolute inset-0 -z-0 ecg-grid-fade opacity-70" />
        <div className="relative container-page py-12 md:py-14">
          <p className="inline-flex items-center gap-2 rounded-full border border-sun-100 bg-paper/80 px-3.5 py-1.5 text-sm font-semibold text-sun-700">
            <Sparkles className="size-4 text-sun-500" aria-hidden="true" /> Doctor matching
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold md:text-4xl">Get matched with the right doctor</h1>
          <p className="mt-3 max-w-2xl text-lg text-ink-600">
            Tell us what&apos;s wrong and what suits you. We rank doctors on six clear factors and show exactly why each
            one is recommended.
          </p>
          <Suspense fallback={<div className="mt-8 h-64 animate-pulse rounded-panel bg-paper/70" />}>
            <ProblemPicker searchParams={searchParams} />
            <MatchForm searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
      <div className="container-page py-10">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-panel bg-apricot-50" />}>
          <MatchResults searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function ProblemPicker({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const active = first(sp.concern);
  const keep = new URLSearchParams(
    ["mode", "city", "lang", "fee"].flatMap((k) => (first(sp[k]) ? [[k, first(sp[k])]] : [])),
  );
  return (
    <section aria-labelledby="pick-heading" className="mt-8">
      <h2 id="pick-heading" className="text-lg font-bold">
        Tap what&apos;s bothering you
      </h2>
      <p className="mt-1 mb-4 text-sm text-ink-600">Or describe it in your own words in the form below.</p>
      <ConcernTiles
        active={active}
        size={active ? "sm" : "md"}
        href={(slug) => {
          const q = new URLSearchParams(keep);
          q.set("concern", slug);
          return `/match?${q}`;
        }}
      />
    </section>
  );
}

async function MatchForm({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const concern = concernBySlug.get(first(sp.concern));
  return (
    <Form
      action="/match"
      className="mt-8 grid gap-5 rounded-panel border border-line bg-paper/90 p-5 shadow-panel backdrop-blur-md md:grid-cols-6 md:p-6"
    >
      <div className="grid gap-1.5 md:col-span-4">
        <Label htmlFor="m-q">What would you like help with?</Label>
        <Input
          id="m-q"
          name="q"
          defaultValue={first(sp.q) || concern?.label || ""}
          placeholder="For example: knee pain when climbing stairs"
          autoComplete="off"
          maxLength={300}
        />
      </div>
      <div className="grid gap-1.5 md:col-span-2">
        <Label htmlFor="m-specialty">Or choose a specialty</Label>
        <NativeSelect id="m-specialty" name="specialty" defaultValue={first(sp.specialty)}>
          <option value="">Let us suggest</option>
          {SPECIALIZATIONS.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <fieldset className="grid gap-2 md:col-span-2">
        <legend className="mb-1.5 text-sm font-semibold">Visit type</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {[
            ["", "Either"],
            ["in_person", "In the clinic"],
            ["online", "Online"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-[0.95rem]">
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
        </div>
      </fieldset>
      <div className="grid gap-1.5 md:col-span-1">
        <Label htmlFor="m-city">Nearest city</Label>
        <NativeSelect id="m-city" name="city" defaultValue={first(sp.city)}>
          <option value="">Either</option>
          <option value="Islamabad">Islamabad</option>
          <option value="Rawalpindi">Rawalpindi</option>
        </NativeSelect>
      </div>
      <div className="grid gap-1.5 md:col-span-1">
        <Label htmlFor="m-lang">Language</Label>
        <NativeSelect id="m-lang" name="lang" defaultValue={first(sp.lang)}>
          <option value="">Any</option>
          {LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5 md:col-span-1">
        <Label htmlFor="m-fee">Fee up to</Label>
        <NativeSelect id="m-fee" name="fee" defaultValue={first(sp.fee)}>
          <option value="">Any fee</option>
          {FEES.map((f) => (
            <option key={f} value={f}>
              Rs {f.toLocaleString("en-PK")}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex items-end md:col-span-1">
        <Button type="submit" className="w-full">
          <Sparkles aria-hidden="true" /> Match me
        </Button>
      </div>
    </Form>
  );
}

async function MatchResults({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 300);
  const concernSlug = first(sp.concern);
  const specialty = specializationBySlug.get(first(sp.specialty));
  const modeRaw = first(sp.mode);
  const mode = modeRaw === "in_person" || modeRaw === "online" ? modeRaw : undefined;
  const cityRaw = first(sp.city);
  const city = cityRaw === "Islamabad" || cityRaw === "Rawalpindi" ? cityRaw : undefined;
  const language = LANGUAGES.includes(first(sp.lang)) ? first(sp.lang) : undefined;
  const fee = Number(first(sp.fee));
  const maxFee = FEES.includes(fee) ? fee : undefined;

  const submitted = Boolean(q || concernSlug || specialty || mode || city || language || maxFee);
  if (!submitted) return <HowItWorks />;

  const emergency = detectEmergency(q);
  const concerns = concernSlug
    ? [concernBySlug.get(concernSlug)].filter((c) => c !== undefined)
    : q
      ? matchConcerns(q)
      : [];
  const suggestions = specialty ? [] : suggestSpecialties(concerns);
  const relevance = new Map<string, number>(
    specialty ? [[specialty.slug, 1]] : suggestions.map((s) => [s.specialization.slug, s.relevance]),
  );
  const unmatched = Boolean(q) && !specialty && suggestions.length === 0;

  await connection(); // "today" is request-time
  const today = clinicToday();
  const { results, weights, considered, excluded } = await recommendDoctors({
    specialtyRelevance: relevance,
    city,
    mode,
    language,
    maxFee,
    today,
  });
  const anyDemo = results.some((r) => r.doctor.is_demo);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="grid gap-5">
        {emergency ? <EmergencyNotice /> : null}

        {unmatched ? (
          <p className="flex gap-2 rounded-control bg-apricot-50 px-4 py-3 text-sm text-ink-700">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            We couldn&apos;t link &ldquo;{q}&rdquo; to a specialty, so these doctors are ranked on everything else. Try
            other words, or choose a specialty. General Medicine is a good place to start.
          </p>
        ) : suggestions.length ? (
          <p className="text-ink-700">
            For <span className="font-semibold">{concerns.map((c) => c.label.toLowerCase()).join(" and ")}</span>, we
            looked at{" "}
            {suggestions.map((s, i) => (
              <span key={s.specialization.slug}>
                {i > 0 ? (i === suggestions.length - 1 ? " and " : ", ") : ""}
                <span className="font-semibold">{s.specialization.name}</span>
              </span>
            ))}
            .
          </p>
        ) : specialty ? (
          <p className="text-ink-700">
            Showing <span className="font-semibold">{specialty.name}</span> doctors.
          </p>
        ) : null}

        {anyDemo ? <DemoNotice /> : null}

        {results.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No doctors fit all of these"
            description={
              excluded
                ? "Your language or fee choice ruled out every doctor. Try relaxing one of them."
                : "No published doctor matches this yet. Try a different visit type or specialty."
            }
            action={
              <Button asChild variant="outline">
                <Link href="/match">Start again</Link>
              </Button>
            }
          />
        ) : (
          <>
            <h2 className="text-xl font-bold">
              Top {results.length} of {considered} doctor{considered === 1 ? "" : "s"}
            </h2>
            <ol className="grid gap-4">
              {results.map((r, i) => (
                <MatchCard key={r.doctor.doctor_id} doctor={r.doctor} match={r.match} rank={i + 1} today={today} />
              ))}
            </ol>
          </>
        )}
      </div>

      <aside className="grid gap-4 lg:sticky lg:top-24">
        <WeightsPanel weights={weights} />
        <SafetyPanel />
      </aside>
    </div>
  );
}

function WeightsPanel({ weights }: { weights: Record<(typeof FACTORS)[number], number> }) {
  return (
    <section aria-labelledby="weights-heading" className="rounded-panel border border-line bg-paper p-5 shadow-panel">
      <h2 id="weights-heading" className="flex items-center gap-2 font-bold">
        <Scale className="size-4 text-sun-600" aria-hidden="true" /> How we rank
      </h2>
      <ul className="mt-3 grid gap-2 text-sm">
        {FACTORS.map((f) => (
          <li key={f}>
            <div className="flex justify-between">
              <span>{FACTOR_LABELS[f]}</span>
              <span className="font-semibold tabular-nums">{Math.round(weights[f] * 100)}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sun-50">
              <div className="h-full rounded-full bg-sun-500" style={{ width: `${weights[f] * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-600">
        Weights are set by the clinic. They are product-design choices, not clinical evidence.
      </p>
    </section>
  );
}

function SafetyPanel() {
  return (
    <section className="rounded-panel border border-teal-100 bg-teal-50 p-5 text-sm">
      <h2 className="flex items-center gap-2 font-bold text-teal-700">
        <ShieldCheck className="size-4" aria-hidden="true" /> Good to know
      </h2>
      <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-ink-700">
        <li>This is not a diagnosis. It suggests which kind of doctor usually helps.</li>
        <li>Nothing you type here is stored.</li>
        <li>In an emergency, call 1122 or go to the nearest emergency department.</li>
      </ul>
    </section>
  );
}

async function HowItWorks() {
  const weights = await getMatchingWeights();
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <section aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-xl font-bold">
          How matching works
        </h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Describe it", "We link your words to the specialties that usually help. No diagnosis is made."],
            ["We score doctors", "Each doctor gets six factor scores, weighted by the clinic, adding up to 100."],
            ["You decide", "Every recommendation shows its reasons. Compare, then book the one that suits you."],
          ].map(([title, body], i) => (
            <li key={title} className="rounded-panel border border-line bg-paper p-5 shadow-panel">
              <span className="grid size-8 place-items-center rounded-full bg-sun-50 font-display font-bold text-sun-700">
                {i + 1}
              </span>
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-1 text-sm text-ink-600">{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <aside className="grid content-start gap-4">
        <WeightsPanel weights={weights} />
        <SafetyPanel />
      </aside>
    </div>
  );
}
