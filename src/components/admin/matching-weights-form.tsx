"use client";

import { useState, useTransition } from "react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-hydrated";
import type { ActionResult } from "@/lib/actions/result";
import { DEFAULT_WEIGHTS, FACTORS, FACTOR_LABELS, type Factor } from "@/lib/matching/score";
import { cn } from "@/lib/utils";
import { saveMatchingWeights } from "@/app/admin/settings/actions";

const HINTS: Record<Factor, string> = {
  specialization: "How well the doctor's specialty fits the concern",
  qualifications: "Postgraduate qualifications listed",
  experience: "Years in practice (full marks at 25)",
  availability: "How soon the doctor has open hours",
  feedback: "Verified reviews (demo ratings for synthetic doctors)",
  location: "Practising in the patient's chosen city",
};

const toPercent = (w: Record<Factor, number>) =>
  Object.fromEntries(FACTORS.map((f) => [f, String(Math.round(w[f] * 100))])) as Record<Factor, string>;

export function MatchingWeightsForm({ current }: { current: Record<Factor, number> }) {
  const hydrated = useHydrated();
  const [values, setValues] = useState(() => toPercent(current));
  const [result, setResult] = useState<ActionResult>();
  const [pending, startTransition] = useTransition();
  const total = FACTORS.reduce((s, f) => s + (Number(values[f]) || 0), 0);

  return (
    <form
      method="post"
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setResult(undefined);
        startTransition(async () => setResult(await saveMatchingWeights(values)));
      }}
    >
      <ul className="grid gap-3 sm:grid-cols-2">
        {FACTORS.map((f) => (
          <li key={f} className="grid grid-cols-[1fr_5.5rem] items-center gap-3 rounded-control border border-line p-3">
            <label htmlFor={`w-${f}`}>
              <span className="block font-semibold">{FACTOR_LABELS[f]}</span>
              <span className="block text-xs text-ink-600">{HINTS[f]}</span>
            </label>
            <div className="relative">
              <Input
                id={`w-${f}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={values[f]}
                onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
                className="pr-7 text-right tabular-nums"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-600">
                %
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p
        className={cn("text-sm font-semibold", total === 100 ? "text-pulse-700" : "text-coral-600")}
        aria-live="polite"
      >
        Total: {total}% {total === 100 ? "" : "(must be 100%)"}
      </p>
      {result && !result.ok ? <FormAlert tone="error">{result.error}</FormAlert> : null}
      {result?.ok ? <FormAlert tone="success">{result.message}</FormAlert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!hydrated || pending || total !== 100}>
          {pending ? "Saving…" : "Save weights"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setValues(toPercent(DEFAULT_WEIGHTS))}>
          Reset to 40/20/15/10/10/5
        </Button>
      </div>
    </form>
  );
}
