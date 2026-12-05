import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ChevronLeft, GraduationCap, Info, Languages, MapPin, Stethoscope, Video } from "lucide-react";
import { DoctorAvatar } from "@/components/doctors/doctor-avatar";
import { ProfileStatusBadge, RatingLine } from "@/components/doctors/profile-labels";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { DemoNotice, ILLUSTRATIVE_METRICS_NOTICE, SYNTHETIC_DOCTOR_NOTICE } from "@/components/shared/notices";
import { DAY_NAMES, formatClinicDate, formatClockTime, formatMonthYear, formatPKR } from "@/lib/format";
import { getDoctorProfile, type DoctorProfile } from "@/services/doctors/directory";
import { getAvailableSlots } from "@/services/appointments/slots";
import { getAuthContext } from "@/lib/auth/session";
import { BookingForm } from "@/components/booking/booking-forms";
import { GuestBookingForm } from "@/components/booking/guest-booking-form";

export const metadata: Metadata = { title: "Doctor profile" };

export default function DoctorDetailPage({ params }: PageProps<"/doctors/[id]">) {
  return (
    <div className="container-page py-8 md:py-12">
      <Link
        href="/find-doctor"
        className="inline-flex items-center gap-1 text-sm font-semibold text-teal-600 hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden="true" /> Back to Find a doctor
      </Link>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-panel bg-apricot-50" />}>
        <DoctorProfileView params={params} />
      </Suspense>
    </div>
  );
}

async function DoctorProfileView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doctor = await getDoctorProfile(id);
  if (!doctor) notFound();

  const primary = doctor.specialties.find((s) => s.is_primary) ?? doctor.specialties[0];

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div className="grid gap-6">
        {/* Header */}
        <Panel className="p-6 md:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <DoctorAvatar name={doctor.display_name} seed={doctor.slug} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="text-3xl font-bold">{doctor.display_name}</h1>
              <p className="mt-1 text-lg text-ink-600">{doctor.professional_title}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {doctor.specialties.map((s) => (
                  <Link
                    key={s.slug}
                    href={`/find-doctor?specialty=${s.slug}`}
                    className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-700 hover:underline"
                  >
                    {s.name}
                  </Link>
                ))}
                <ProfileStatusBadge isDemo={doctor.is_demo} isVerified={doctor.is_verified} />
              </div>
              <div className="mt-4">
                <RatingLine
                  verifiedAverage={doctor.verified_reviews.average}
                  verifiedCount={doctor.verified_reviews.count}
                  demoRating={doctor.demo_rating}
                  demoCount={doctor.demo_review_count}
                />
              </div>
            </div>
          </div>
          {doctor.is_demo ? <DemoNotice className="mt-5">{SYNTHETIC_DOCTOR_NOTICE}</DemoNotice> : null}
        </Panel>

        {/* About */}
        <Panel>
          <PanelHeader title="About" />
          <p className="max-w-prose">{doctor.biography}</p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <Fact icon={Stethoscope} label="Experience" value={`${doctor.experience_years} years`} />
            <Fact icon={GraduationCap} label="Trained in" value={doctor.training_country ?? "Not stated"} />
            <Fact icon={Languages} label="Languages" value={doctor.languages.join(", ")} />
          </dl>
        </Panel>

        {/* Qualifications */}
        <Panel>
          <PanelHeader
            title="Qualifications and training"
            description={doctor.is_demo ? "Illustrative entries from fictional demonstration institutions." : undefined}
          />
          <ol className="grid gap-3">
            {doctor.qualifications.map((q) => (
              <li key={`${q.qualification}-${q.year}`} className="flex gap-4 border-l-2 border-apricot-300 pl-4">
                <span className="w-12 shrink-0 font-display font-bold text-ink-600 tabular-nums">{q.year}</span>
                <span>
                  <span className="font-semibold">{q.qualification}</span>
                  <span className="block text-sm text-ink-600">
                    {q.institution}
                    {q.country ? `, ${q.country}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>

        {/* Procedures */}
        {doctor.procedures.length > 0 ? <Procedures doctor={doctor} /> : null}

        {/* Reviews */}
        <Panel>
          <PanelHeader title="Patient reviews" description="Only patients with a completed appointment can review." />
          {doctor.verified_reviews.count === 0 ? (
            <p className="text-ink-600">
              No verified reviews yet.
              {doctor.is_demo && doctor.demo_rating !== null
                ? ` The ${Number(doctor.demo_rating).toFixed(1)} rating shown above is illustrative demonstration data, not real patient feedback.`
                : ""}
            </p>
          ) : (
            <ul className="grid gap-4">
              {doctor.verified_reviews.recent.map((r) => (
                <li key={r.created_at} className="border-b border-line pb-4 last:border-0">
                  <p className="font-semibold">{r.rating} out of 5</p>
                  {r.text ? <p className="mt-1">{r.text}</p> : null}
                  <p className="mt-1 text-xs text-ink-600">{formatClinicDate(r.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Sidebar */}
      <aside className="grid gap-6 lg:sticky lg:top-24">
        <Panel tone="apricot">
          <p className="text-sm text-ink-600">Consultation fee</p>
          <p className="font-display text-3xl font-bold">{formatPKR(Number(doctor.consultation_fee))}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {doctor.consultation_types.includes("in_person") ? (
              <Badge tone="outline">
                <MapPin aria-hidden="true" /> In the clinic
              </Badge>
            ) : null}
            {doctor.consultation_types.includes("online") ? (
              <Badge tone="outline">
                <Video aria-hidden="true" /> Online
              </Badge>
            ) : null}
          </div>
          <div className="mt-5 border-t border-apricot-200 pt-5">
            <h2 className="mb-4 text-lg font-bold">Book an appointment</h2>
            <Suspense fallback={<div className="h-48 animate-pulse rounded-control bg-paper/70" />}>
              <BookingPanel doctor={doctor} />
            </Suspense>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Weekly schedule" description="Times in Pakistan Standard Time" />
          <Schedule doctor={doctor} />
        </Panel>

        {primary ? (
          <p className="text-sm text-ink-600">
            Looking for someone else?{" "}
            <Link
              href={`/find-doctor?specialty=${primary.slug}`}
              className="font-semibold text-teal-600 hover:underline"
            >
              See other {primary.name} doctors
            </Link>
          </p>
        ) : null}
      </aside>
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Stethoscope; label: string; value: string }) {
  return (
    <div className="flex gap-2.5">
      <Icon className="mt-0.5 size-4.5 shrink-0 text-teal-600" aria-hidden="true" />
      <div>
        <dt className="text-sm text-ink-600">{label}</dt>
        <dd className="font-semibold">{value}</dd>
      </div>
    </div>
  );
}

function Schedule({ doctor }: { doctor: DoctorProfile }) {
  if (doctor.availability.length === 0) return <p className="text-sm text-ink-600">No regular sessions listed.</p>;
  return (
    <ul className="grid gap-2.5 text-sm">
      {doctor.availability.map((a) => (
        <li key={`${a.day_of_week}-${a.start}-${a.type}`} className="flex items-start justify-between gap-3">
          <span className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
            <span>
              <span className="font-semibold">{DAY_NAMES[a.day_of_week]}</span>
              <span className="block text-ink-600">
                {a.type === "online" ? "Online" : `${a.clinic?.city ?? "Clinic"}, ${a.clinic?.area ?? ""}`}
                {a.clinic?.is_demo ? " (demo location)" : ""}
              </span>
            </span>
          </span>
          <span className="text-right tabular-nums">
            {formatClockTime(a.start)}–{formatClockTime(a.end)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Procedures({ doctor }: { doctor: DoctorProfile }) {
  return (
    <Panel>
      <PanelHeader
        title="Procedures"
        description="Reported numbers with how outcomes were defined and the period covered."
      />
      {doctor.is_demo ? (
        <p className="mb-4 flex gap-2 rounded-control border border-apricot-300 bg-apricot-100 px-3 py-2 text-sm font-semibold text-apricot-700">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {ILLUSTRATIVE_METRICS_NOTICE}
        </p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-apricot-300 text-ink-600">
              <th scope="col" className="py-2 pr-3 font-semibold">
                Procedure
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                Cases
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                Successful
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">
                Rate
              </th>
              <th scope="col" className="py-2 font-semibold">
                Period
              </th>
            </tr>
          </thead>
          <tbody>
            {doctor.procedures.flatMap((p) =>
              (p.metrics ?? []).map((m) => (
                <tr key={`${p.name}-${m.reporting_start}`} className="border-b border-line align-top">
                  <td className="py-3 pr-3">
                    <span className="font-semibold">{p.name}</span>
                    <span className="block text-xs text-ink-600">Outcome: {m.outcome_definition}</span>
                    <span className="block text-xs text-ink-600">Source: {m.source}</span>
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums">{m.total_cases}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{m.successful_outcomes}</td>
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums">
                    {((m.successful_outcomes / m.total_cases) * 100).toFixed(1)}%
                  </td>
                  <td className="py-3 text-xs text-ink-600">
                    {formatMonthYear(m.reporting_start)} to {formatMonthYear(m.reporting_end)}
                  </td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

async function BookingPanel({ doctor }: { doctor: DoctorProfile }) {
  const [slots, ctx] = await Promise.all([getAvailableSlots(doctor.doctor_id, 14), getAuthContext()]);
  const clinic = doctor.availability.find((a) => a.clinic)?.clinic;
  const clinicLabel = clinic ? `${clinic.city}, ${clinic.area}${clinic.is_demo ? " (demo location)" : ""}` : undefined;

  if (!ctx) {
    if (slots.length === 0) return <p className="text-sm text-ink-600">No free times in the next two weeks.</p>;
    return (
      <div className="grid gap-4">
        <p className="text-sm text-ink-600">
          Pick a time, then add the patient&apos;s name and mobile number. No account needed. You can create a login
          afterwards to keep your history and message the doctor.
        </p>
        {doctor.is_demo ? (
          <p className="text-sm text-apricot-700">
            This is a demo profile, so the booking is a demo booking. No real doctor will see it.
          </p>
        ) : null}
        <GuestBookingForm
          doctorId={doctor.doctor_id}
          doctorSlug={doctor.slug}
          slots={slots.map((s) => ({ starts_at: s.starts_at, consultation_type: s.consultation_type }))}
          offeredTypes={doctor.consultation_types}
          clinicLabel={clinicLabel}
        />
        <p className="border-t border-line pt-3 text-sm text-ink-600">
          Already registered?{" "}
          <Link href={`/login?next=/doctors/${doctor.slug}`} className="font-semibold text-teal-700 hover:underline">
            Sign in to book
          </Link>
        </p>
      </div>
    );
  }
  if (!ctx.patientId) {
    return <p className="text-sm text-ink-600">Bookings are made from a patient account.</p>;
  }
  return (
    <div className="grid gap-3">
      {doctor.is_demo ? (
        <p className="text-sm text-apricot-700">
          This is a demo profile, so the booking is a demo booking. No real doctor will see it.
        </p>
      ) : null}
      <BookingForm
        doctorId={doctor.doctor_id}
        doctorSlug={doctor.slug}
        slots={slots.map((s) => ({ starts_at: s.starts_at, consultation_type: s.consultation_type }))}
        offeredTypes={doctor.consultation_types}
        clinicLabel={clinicLabel}
      />
    </div>
  );
}
