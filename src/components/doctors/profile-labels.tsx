import { BadgeCheck, FlaskConical, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ProfileStatusBadge({ isDemo, isVerified }: { isDemo: boolean; isVerified: boolean }) {
  if (isDemo)
    return (
      <Badge tone="neutral" title="Synthetic demonstration profile — not a real healthcare professional.">
        <FlaskConical aria-hidden="true" /> Demo profile
      </Badge>
    );
  if (isVerified)
    return (
      <Badge tone="success">
        <BadgeCheck aria-hidden="true" /> Verified doctor
      </Badge>
    );
  return null;
}

/**
 * Verified patient reviews and synthetic demo ratings are never mixed: a demo rating is always
 * labelled as illustrative.
 */
export function RatingLine({
  verifiedAverage,
  verifiedCount,
  demoRating,
  demoCount,
}: {
  verifiedAverage: number | null;
  verifiedCount: number;
  demoRating: number | null;
  demoCount: number | null;
}) {
  if (verifiedCount > 0 && verifiedAverage !== null)
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <Star className="size-4 fill-apricot-300 text-apricot-700" aria-hidden="true" />
        <strong>{Number(verifiedAverage).toFixed(1)}</strong>
        <span className="text-ink-600">({verifiedCount} verified reviews)</span>
      </span>
    );
  if (demoRating !== null)
    return (
      <span className="inline-flex items-center gap-1 text-sm">
        <Star className="size-4 text-ink-400" aria-hidden="true" />
        <strong>{Number(demoRating).toFixed(1)}</strong>
        <span className="text-ink-600">illustrative rating ({demoCount ?? 0})</span>
      </span>
    );
  return <span className="text-sm text-ink-600">No reviews yet</span>;
}
