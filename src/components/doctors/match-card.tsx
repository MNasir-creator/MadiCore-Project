import Link from "next/link";
import { CalendarCheck2, FlaskConical, MapPin, Video } from "lucide-react";
import { DoctorAvatar } from "./doctor-avatar";
import { ProfileStatusBadge } from "./profile-labels";
import { Button } from "@/components/ui/button";
import { formatNextAvailable, formatPKR } from "@/lib/format";
import { topReasons, type MatchResult } from "@/lib/matching/score";
import { cn } from "@/lib/utils";
import type { DirectoryDoctor } from "@/services/doctors/directory";

function ScoreRing({ score, id }: { score: number; id: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-18 shrink-0 place-items-center" aria-hidden="true">
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-sun-100)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-sun-300)" />
            <stop offset="1" stopColor="var(--color-sun-600)" />
          </linearGradient>
        </defs>
      </svg>
      <span className="font-display text-xl font-bold tabular-nums">{score}</span>
    </div>
  );
}

export function MatchCard({
  doctor,
  match,
  rank,
  today,
}: {
  doctor: DirectoryDoctor;
  match: MatchResult;
  rank: number;
  today: string;
}) {
  const reasons = topReasons(match);
  return (
    <li className="rounded-panel border border-line bg-paper p-5 shadow-panel md:p-6">
      <div className="flex flex-wrap items-start gap-4">
        <ScoreRing score={match.score} id={`ring-${doctor.doctor_id}`} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-sun-700 uppercase">
            {rank === 1 ? "Best match" : `Match ${rank}`} · {match.score} out of 100
          </p>
          <h3 className="mt-0.5 text-xl font-bold">
            <Link href={`/doctors/${doctor.slug}`} className="hover:text-teal-700">
              {doctor.display_name}
            </Link>
          </h3>
          <p className="text-sm text-ink-600">{doctor.professional_title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {doctor.primary_specialty_name ? (
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
                {doctor.primary_specialty_name}
              </span>
            ) : null}
            <ProfileStatusBadge isDemo={doctor.is_demo} isVerified={doctor.is_verified} />
          </div>
        </div>
        <DoctorAvatar name={doctor.display_name} seed={doctor.slug} />
      </div>

      {reasons.length ? (
        <p className="mt-4 rounded-control bg-sun-50 px-3.5 py-2.5 text-sm">
          <span className="font-semibold text-sun-700">Why: </span>
          {reasons.join("; ")}.
        </p>
      ) : null}

      <details className="group mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-teal-700 hover:underline">
          See how this score was worked out
        </summary>
        <ul className="mt-3 grid gap-3">
          {match.factors.map((f) => (
            <li key={f.factor} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">
                  {f.label} <span className="font-normal text-ink-600">({Math.round(f.weight * 100)}% weight)</span>
                </span>
                <span className="font-display font-bold tabular-nums">+{f.points.toFixed(1)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-sun-50">
                <div
                  className={cn("h-full rounded-full", f.illustrative ? "bg-sun-300" : "bg-sun-500")}
                  style={{ width: `${Math.round(f.value * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-ink-600">
                {f.reason}
                {f.illustrative ? (
                  <span className="ml-1.5 inline-flex items-center gap-1 text-xs font-semibold text-apricot-700">
                    <FlaskConical className="size-3" aria-hidden="true" /> illustrative demo data
                  </span>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      </details>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-sm">
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-ink-700">
          <span className="inline-flex items-center gap-1.5">
            <CalendarCheck2 className="size-4 text-teal-600" aria-hidden="true" />
            {doctor.next_available_date ? formatNextAvailable(doctor.next_available_date, today) : "No hours soon"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {doctor.consultation_types.includes("in_person") ? (
              <MapPin className="size-4 text-teal-600" aria-hidden="true" />
            ) : (
              <Video className="size-4 text-teal-600" aria-hidden="true" />
            )}
            {doctor.consultation_types.includes("in_person") ? (doctor.practice_location ?? "Clinic") : "Online only"}
          </span>
          <span className="font-semibold">{formatPKR(Number(doctor.consultation_fee))}</span>
        </div>
        <Button asChild size="sm">
          <Link href={`/doctors/${doctor.slug}`}>View and book</Link>
        </Button>
      </div>
    </li>
  );
}
