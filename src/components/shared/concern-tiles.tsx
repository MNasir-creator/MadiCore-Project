import Link from "next/link";
import {
  Baby,
  Bean,
  Bone,
  Brain,
  Droplet,
  Ear,
  Eye,
  Hand,
  HeartPulse,
  Moon,
  Siren,
  Smile,
  Utensils,
  Venus,
  Wind,
  type LucideIcon,
} from "lucide-react";
import { CONCERNS } from "@/lib/catalog/concerns";
import { cn } from "@/lib/utils";

/** How each concern is shown to patients: an icon and the everyday words people use for it. */
const DISPLAY: Record<string, { icon: LucideIcon; examples: string }> = {
  heart: { icon: HeartPulse, examples: "Chest tightness, palpitations, blood pressure" },
  headaches: { icon: Brain, examples: "Headache, migraine, dizziness" },
  skin: { icon: Hand, examples: "Rash, acne, itching, hair loss" },
  joints: { icon: Bone, examples: "Knee or back pain, stiffness, sports injury" },
  digestive: { icon: Utensils, examples: "Stomach pain, acidity, constipation" },
  eyes: { icon: Eye, examples: "Blurred vision, red or itchy eyes" },
  child: { icon: Baby, examples: "Fever, cough or growth in children" },
  "womens-health": { icon: Venus, examples: "Periods, pregnancy, pelvic pain" },
  breathing: { icon: Wind, examples: "Cough, asthma, shortness of breath" },
  "mental-health": { icon: Moon, examples: "Stress, low mood, poor sleep" },
  "diabetes-thyroid": { icon: Droplet, examples: "Sugar, thyroid, weight changes" },
  "urinary-kidney": { icon: Bean, examples: "Burning urine, kidney stones" },
  "ear-nose-throat": { icon: Ear, examples: "Sore throat, sinus, ear pain" },
  teeth: { icon: Smile, examples: "Toothache, bleeding gums" },
};

/**
 * Tappable "what's bothering you?" tiles. Each one opens a ranked shortlist of doctors for that
 * problem. The last tile is for emergencies and calls 1122 instead.
 */
export function ConcernTiles({
  active,
  href = (slug) => `/match?concern=${slug}`,
  size = "md",
  className,
}: {
  active?: string;
  href?: (slug: string) => string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid gap-2.5",
        size === "md" ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-5",
        className,
      )}
    >
      {CONCERNS.map((c, i) => {
        const d = DISPLAY[c.slug];
        const Icon = d?.icon ?? HeartPulse;
        const on = active === c.slug;
        return (
          <li key={c.slug} className="stagger-item" style={{ "--i": i } as React.CSSProperties}>
            <Link
              href={href(c.slug)}
              aria-current={on ? "true" : undefined}
              className={cn(
                "group flex h-full concern-tile gap-3 rounded-control border bg-paper text-left",
                size === "md" ? "flex-col p-4" : "items-center p-3",
                on ? "border-teal-600 bg-teal-50 shadow-panel" : "border-line",
              )}
            >
              <span
                className={cn(
                  "grid shrink-0 place-items-center rounded-full",
                  size === "md" ? "size-10" : "size-8",
                  on ? "bg-teal-600 text-white" : "bg-sun-50 text-sun-700",
                )}
              >
                <Icon className={size === "md" ? "size-5" : "size-4"} aria-hidden="true" />
              </span>
              <span>
                <span className="block leading-snug font-semibold text-ink-900">{c.label}</span>
                {size === "md" && d ? <span className="mt-1 block text-sm text-ink-600">{d.examples}</span> : null}
              </span>
            </Link>
          </li>
        );
      })}
      <li className="stagger-item" style={{ "--i": CONCERNS.length } as React.CSSProperties}>
        <a
          href="tel:1122"
          className={cn(
            "flex h-full concern-tile gap-3 rounded-control border border-coral-600/30 bg-coral-50 text-left",
            size === "md" ? "flex-col p-4" : "items-center p-3",
          )}
        >
          <span
            className={cn(
              "grid shrink-0 place-items-center rounded-full bg-coral-600 text-white",
              size === "md" ? "size-10" : "size-8",
            )}
          >
            <Siren className={size === "md" ? "size-5" : "size-4"} aria-hidden="true" />
          </span>
          <span>
            <span className="block leading-snug font-semibold text-coral-600">Emergency: call 1122</span>
            {size === "md" ? (
              <span className="mt-1 block text-sm text-ink-700">
                Severe chest pain, can&apos;t breathe, heavy bleeding
              </span>
            ) : null}
          </span>
        </a>
      </li>
    </ul>
  );
}
