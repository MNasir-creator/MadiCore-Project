import Link from "next/link";
import {
  CalendarCheck2,
  FileLock2,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  ScrollText,
  Search,
  Siren,
  Stethoscope,
  UserRound,
  Video,
} from "lucide-react";
import { Suspense } from "react";
import { PulseBackdrop } from "@/components/brand/pulse-backdrop";
import { getAvailabilitySummary } from "@/services/doctors/directory";
import { Button } from "@/components/ui/button";
import { ConcernTiles } from "@/components/shared/concern-tiles";
import { Reveal } from "@/components/shared/reveal";
import { Input } from "@/components/ui/input";
import Form from "next/form";

const audiences = [
  {
    icon: UserRound,
    title: "Patients",
    body: "Find a specialist, book a visit in the clinic or online, and keep records, prescriptions and invoices together.",
    href: "/register",
    cta: "Create patient account",
  },
  {
    icon: Stethoscope,
    title: "Doctors",
    body: "Manage your calendar, write consultation notes and prescriptions, and message your patients securely.",
    href: "/register/doctor",
    cta: "Apply to join",
  },
  {
    icon: LayoutDashboard,
    title: "Clinic team",
    body: "Verify doctors, run billing, track medicine stock by batch and expiry, and see how the clinic is doing.",
    href: "/services",
    cta: "See clinic tools",
  },
];

const steps = [
  {
    title: "Describe what's wrong",
    body: "Type a concern in your own words. We suggest the kind of specialist who usually helps.",
  },
  {
    title: "Choose a doctor and a time",
    body: "Compare qualifications, fees and next availability, then pick in-clinic or online.",
  },
  { title: "Have your consultation", body: "Visit the clinic in Islamabad or Rawalpindi, or join online from home." },
  {
    title: "Keep everything in one place",
    body: "Your notes, prescription and invoice arrive in your portal, ready to download.",
  },
];

const safeguards = [
  {
    icon: KeyRound,
    title: "Only you and your doctors",
    body: "Access rules are enforced by the database itself, not just the screen you're looking at.",
  },
  {
    icon: FileLock2,
    title: "Private documents",
    body: "Reports and prescriptions sit in private storage and open through links that expire in a minute.",
  },
  {
    icon: ScrollText,
    title: "Every access recorded",
    body: "Sensitive actions are written to an audit log that ordinary accounts can't edit.",
  },
];

/** Real figures from the directory, refreshed every few minutes. */
async function TodayStrip() {
  const { hoursToday, hoursTomorrow, online } = await getAvailabilitySummary();
  const soon = hoursToday > 0 ? { when: "today", n: hoursToday } : { when: "tomorrow", n: hoursTomorrow };
  return (
    <dl className="grid grid-cols-1 overflow-hidden rounded-panel border border-sun-100 bg-paper/80 text-left shadow-panel backdrop-blur-md sm:grid-cols-3">
      <div className="flex items-center gap-3 px-5 py-4">
        <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
          <span className="absolute inset-0 animate-ping rounded-full bg-sun-500 opacity-60 motion-reduce:animate-none" />
          <span className="relative size-2.5 rounded-full bg-sun-500" />
        </span>
        <div>
          <dt className="text-sm text-ink-600">Seeing patients {soon.when}</dt>
          <dd className="font-display text-xl font-bold text-ink-900">{soon.n} doctors</dd>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-sun-100 px-5 py-4 sm:border-t-0 sm:border-l">
        <Video className="size-4 shrink-0 text-teal-600" aria-hidden="true" />
        <div>
          <dt className="text-sm text-ink-600">Offer online visits</dt>
          <dd className="font-display text-xl font-bold text-ink-900">{online} doctors</dd>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-sun-100 px-5 py-4 sm:border-t-0 sm:border-l">
        <UserRound className="size-4 shrink-0 text-teal-600" aria-hidden="true" />
        <div>
          <dt className="text-sm text-ink-600">No account needed</dt>
          <dd className="font-display text-base font-bold text-ink-900">Book with your name and mobile</dd>
        </div>
      </div>
    </dl>
  );
}

export default function HomePage() {
  return (
    <>
      {/* Hero: a full-width heartbeat sweeps behind the content */}
      <section className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_90%_70%_at_50%_0%,var(--color-sun-50),transparent_70%),linear-gradient(to_bottom,var(--color-paper),var(--color-apricot-50))]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 ecg-grid-fade" />
        <div
          aria-hidden="true"
          className="absolute -top-40 left-1/2 -z-10 size-[42rem] -translate-x-1/2 rounded-full bg-sun-100/60 blur-3xl"
        />
        <PulseBackdrop className="-z-10" />
        {/* soft haze keeps the text readable where the trace passes behind it */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[8%] -z-5 mx-auto h-[62%] max-w-4xl bg-[radial-gradient(ellipse_closest-side,rgb(255_255_255/0.88),rgb(255_255_255/0.6)_55%,transparent)]"
        />

        <div className="container-page flex min-h-[36rem] flex-col items-center pt-14 pb-10 text-center md:min-h-[42rem] md:pt-20">
          <p
            className="inline-flex hero-enter items-center gap-2 rounded-full border border-sun-100 bg-paper/80 px-3.5 py-1.5 text-sm font-semibold text-sun-700 shadow-panel backdrop-blur-md"
            style={{ "--enter-delay": "0ms" } as React.CSSProperties}
          >
            <HeartPulse className="size-4 text-sun-500" aria-hidden="true" /> Serving Islamabad and Rawalpindi
          </p>
          <h1
            className="mt-5 max-w-3xl hero-enter text-[1.9rem] leading-[1.1] font-extrabold text-balance sm:text-[2.5rem] md:text-[3rem]"
            style={{ "--enter-delay": "60ms" } as React.CSSProperties}
          >
            Your clinic, connected from first symptom to follow-up.
          </h1>
          <p
            className="mt-4 max-w-xl hero-enter text-base text-pretty text-ink-600 md:text-lg"
            style={{ "--enter-delay": "120ms" } as React.CSSProperties}
          >
            Tell us what&apos;s wrong and book the right specialist, in the clinic or online. No account needed.
          </p>

          <Form
            action="/match"
            className="mt-7 flex w-full max-w-xl hero-enter flex-col gap-2 rounded-panel border border-line bg-paper/90 p-2 shadow-lift backdrop-blur-md sm:flex-row"
            style={{ "--enter-delay": "180ms" } as React.CSSProperties}
          >
            <label htmlFor="hero-q" className="sr-only">
              What&apos;s bothering you?
            </label>
            <Input
              id="hero-q"
              name="q"
              autoComplete="off"
              maxLength={300}
              placeholder="What's bothering you? e.g. knee pain"
              className="h-12 border-transparent bg-transparent shadow-none focus-visible:border-teal-600 sm:flex-1"
            />
            <Button type="submit" size="lg" className="h-12">
              <Search aria-hidden="true" /> Find my doctor
            </Button>
          </Form>
          <p
            className="mt-3 hero-enter text-sm text-ink-600"
            style={{ "--enter-delay": "220ms" } as React.CSSProperties}
          >
            or{" "}
            <Link href="/find-doctor" className="font-semibold text-teal-700 hover:underline">
              browse all doctors
            </Link>
          </p>

          <div
            className="mt-auto grid w-full max-w-3xl hero-enter gap-3 pt-10"
            style={{ "--enter-delay": "280ms" } as React.CSSProperties}
          >
            <Suspense fallback={<div className="h-[4.5rem] rounded-panel border border-sun-100 bg-paper/70" />}>
              <TodayStrip />
            </Suspense>
            <p className="flex items-center justify-center gap-2 rounded-control border border-coral-600/20 bg-paper/85 px-4 py-2.5 text-sm text-coral-600 backdrop-blur-md">
              <Siren className="size-4 shrink-0" aria-hidden="true" />
              <span>
                Chest pain, trouble breathing or heavy bleeding? Call{" "}
                <a href="tel:1122" className="font-bold underline">
                  1122
                </a>{" "}
                now. Don&apos;t wait for an appointment.
              </span>
            </p>
          </div>
          <p className="mt-3 hidden text-xs text-ink-600 sm:block">
            Move your pointer across the page and watch the heart rate respond.
          </p>
        </div>
      </section>

      {/* Problem tiles */}
      <section aria-labelledby="concern-heading" className="border-y border-apricot-200 bg-apricot-100">
        <div className="container-page py-12 md:py-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="concern-heading" className="text-2xl font-bold md:text-3xl">
                What&apos;s bothering you?
              </h2>
              <p className="mt-2 max-w-xl text-ink-600">
                Tap the closest match and we&apos;ll show the doctors who usually treat it. This isn&apos;t a diagnosis.
              </p>
            </div>
            <Link href="/match" className="text-sm font-semibold text-teal-700 hover:underline">
              Describe it in your own words
            </Link>
          </div>
          <Reveal clip={false}>
            <ConcernTiles />
          </Reveal>
        </div>
      </section>

      {/* Audiences */}
      <section aria-labelledby="audience-heading" className="container-page py-16 md:py-20">
        <Reveal>
          <h2 id="audience-heading" className="max-w-2xl text-2xl font-bold md:text-3xl">
            One platform, with a separate space for each person in the room.
          </h2>
          <div className="mt-10 grid divide-y divide-line border-y border-line md:grid-cols-3 md:divide-x md:divide-y-0">
            {audiences.map((a) => (
              <div key={a.title} className="py-7 md:px-7 md:first:pl-0 md:last:pr-0">
                <a.icon className="size-7 text-teal-600" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-bold">{a.title}</h3>
                <p className="mt-2 text-ink-600">{a.body}</p>
                <Link href={a.href} className="mt-4 inline-block font-semibold text-teal-600 hover:underline">
                  {a.cta}
                </Link>
              </div>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Steps */}
      <section aria-labelledby="steps-heading" className="bg-apricot-50">
        <Reveal>
          <div className="container-page grid gap-10 py-16 md:py-20 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 id="steps-heading" className="text-2xl font-bold md:text-3xl">
                How a visit works
              </h2>
              <p className="mt-3 max-w-sm text-ink-600">
                Choose the clinic when you need an examination. Choose online when a conversation is enough.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 shadow-panel">
                  <CalendarCheck2 className="size-4 text-teal-600" aria-hidden="true" /> In-person
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 shadow-panel">
                  <Video className="size-4 text-teal-600" aria-hidden="true" /> Online
                </span>
              </div>
            </div>
            <ol className="relative grid gap-8 border-l-2 border-apricot-300 pl-8">
              {steps.map((s, i) => (
                <li key={s.title} className="relative">
                  <span
                    className="absolute top-0 -left-[2.95rem] grid size-9 place-items-center rounded-full border-2 border-apricot-300 bg-paper font-display font-bold text-teal-700"
                    aria-hidden="true"
                  >
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 max-w-prose text-ink-600">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </section>

      {/* Safeguards */}
      <section aria-labelledby="safe-heading" className="container-page py-16 md:py-20">
        <Reveal>
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 id="safe-heading" className="text-2xl font-bold md:text-3xl">
                Your records stay yours.
              </h2>
              <p className="mt-3 max-w-sm text-ink-600">
                Health information is personal. MediCore is built so that a mistake in one screen can&apos;t expose it.
              </p>
              <Link href="/privacy" className="mt-4 inline-block font-semibold text-teal-600 hover:underline">
                Read the privacy policy
              </Link>
            </div>
            <ul className="grid gap-6 sm:grid-cols-3">
              {safeguards.map((s) => (
                <li key={s.title}>
                  <s.icon className="size-6 text-pulse-700" aria-hidden="true" />
                  <h3 className="mt-3 font-bold">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-ink-600">{s.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* Doctor CTA */}
      <section className="container-page pb-20">
        <Reveal>
          <div className="flex flex-col items-start justify-between gap-6 rounded-panel bg-teal-700 px-6 py-10 text-white md:flex-row md:items-center md:px-10">
            <div>
              <h2 className="text-2xl font-bold text-white">Are you a doctor in Islamabad or Rawalpindi?</h2>
              <p className="mt-2 max-w-xl text-teal-50">
                Apply with your licence and qualifications. Our team verifies every application before a profile goes
                live.
              </p>
            </div>
            <Button asChild size="lg" className="bg-paper text-teal-700 hover:bg-apricot-100">
              <Link href="/register/doctor">Apply to join</Link>
            </Button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
