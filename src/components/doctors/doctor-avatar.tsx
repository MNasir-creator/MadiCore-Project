import { cn } from "@/lib/utils";

const TINTS = [
  "bg-teal-50 text-teal-700",
  "bg-apricot-100 text-apricot-700",
  "bg-pulse-50 text-pulse-700",
  "bg-teal-100 text-teal-700",
] as const;

/** Generated initials avatar. Demo profiles have no photographs of real people. */
export function DoctorAvatar({ name, seed, size = "md" }: { name: string; seed: string; size?: "md" | "lg" }) {
  const initials = name
    .replace(/^Dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  const tint = TINTS[[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-display font-bold",
        size === "lg" ? "size-20 text-2xl" : "size-14 text-lg",
        tint,
      )}
    >
      {initials}
    </span>
  );
}
