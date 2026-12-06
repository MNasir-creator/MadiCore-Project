"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * Reveals its content once, the first time it scrolls into view (marketing pages only).
 * Children with the `stagger-item` class enter in sequence after it.
 */
export function Reveal({
  as: Tag = "div",
  className,
  clip = true,
  children,
}: {
  as?: "div" | "section";
  className?: string;
  /** false: only start the stagger of children, without clipping the container */
  clip?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.setAttribute("data-visible", "");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -80px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} data-reveal="" className={cn(clip && "reveal", className)}>
      {children}
    </Tag>
  );
}
