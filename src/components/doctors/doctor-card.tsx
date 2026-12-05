import Link from "next/link";
import { CalendarCheck2, GraduationCap, MapPin, Video } from "lucide-react";
import { DoctorAvatar } from "./doctor-avatar";
import { ProfileStatusBadge, RatingLine } from "./profile-labels";
import { formatNextAvailable, formatPKR } from "@/lib/format";
import { countryPhrase } from "@/lib/demo/generate-doctors";
import type { DirectoryDoctor } from "@/services/doctors/directory";

export function DoctorCard({ doctor, today }: { doctor: DirectoryDoctor; today: string }) {
  const qualifications = (Array.isArray(doctor.public_qualifications) ? doctor.public_qualifications : [])
    .map(String)
    .map((q) => q.replace(" (illustrative)", ""))
    .slice(0, 2);
  const online = doctor.consultation_types.includes("online");
  const inPerson = doctor.consultation_types.includes("in_person");

  return (
    <li className="relative flex flex-col rounded-panel border border-line bg-paper p-5 shadow-panel transition-shadow focus-within:shadow-lift hover:shadow-lift">
      <div className="flex items-start gap-4">
        <DoctorAvatar name={doctor.display_name} seed={doctor.slug} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-snug font-bold">
            <Link href={`/doctors/${doctor.slug}`} className="after:absolute after:inset-0 hover:text-teal-700">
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
      </div>

      <dl className="mt-4 grid gap-2 text-sm">
        <div className="flex gap-2">
          <dt className="sr-only">Qualifications</dt>
          <GraduationCap className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <dd>
            {qualifications.join(", ")}. {doctor.experience_years} years&apos; experience, trained in{" "}
            {countryPhrase(doctor.training_country ?? "")}.
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Location and visit types</dt>
          <MapPin className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <dd>
            {inPerson ? doctor.practice_location : "Online only"}
            {online && inPerson ? (
              <span className="ml-2 inline-flex items-center gap-1 text-teal-700">
                <Video className="size-3.5" aria-hidden="true" /> also online
              </span>
            ) : null}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="sr-only">Next available</dt>
          <CalendarCheck2 className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden="true" />
          <dd>
            {doctor.next_available_date ? (
              <>
                Next available <strong>{formatNextAvailable(doctor.next_available_date, today)}</strong>
              </>
            ) : (
              "No sessions in the next two weeks"
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
        <RatingLine
          verifiedAverage={doctor.verified_rating}
          verifiedCount={doctor.verified_review_count}
          demoRating={doctor.demo_rating}
          demoCount={doctor.demo_review_count}
        />
        <p className="text-right">
          <span className="block text-xs text-ink-600">Consultation</span>
          <strong className="font-display text-lg">{formatPKR(Number(doctor.consultation_fee))}</strong>
        </p>
      </div>
    </li>
  );
}
