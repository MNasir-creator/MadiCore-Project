import Link from "next/link";
import { cn } from "@/lib/utils";

/** Mark: a single PQRST complex inside a rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="9" fill="#0B6E69" />
      <path
        d="M4 18h5.2l1.6-2.4 1.5 2.4h1.4l1.3 2 2.2-12.5 2.3 14 1.4-3.5h2.6c.9 0 1.5-2.6 2.6-2.6s1.6 2.6 2.4 2.6"
        fill="none"
        stroke="#FFF4EA"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-control", className)}>
      <LogoMark />
      <span className="font-display text-[1.35rem] font-bold tracking-[-0.03em] text-ink-900">MediCore</span>
    </Link>
  );
}
