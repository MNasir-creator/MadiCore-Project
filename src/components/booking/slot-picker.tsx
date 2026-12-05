"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarX2, MapPin, Video } from "lucide-react";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ActionResult } from "@/lib/actions/result";

type VisitType = "in_person" | "online";
export interface PickerSlot {
  starts_at: string;
  consultation_type: VisitType;
}

const TZ = "Asia/Karachi";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
const dayLabel = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const timeLabel = new Intl.DateTimeFormat("en-PK", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
const longLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
});

export function SlotPicker({
  slots,
  offeredTypes,
  fixedType,
  askReason = false,
  submitLabel,
  clinicLabel,
  beforeSubmit,
  onSubmit,
}: {
  slots: PickerSlot[];
  offeredTypes: VisitType[];
  fixedType?: VisitType;
  askReason?: boolean;
  submitLabel: string;
  clinicLabel?: string;
  /** extra fields shown after the time is chosen, just above the button (e.g. guest details) */
  beforeSubmit?: React.ReactNode;
  onSubmit: (startsAt: string, type: VisitType, reason: string) => Promise<ActionResult | undefined>;
}) {
  const [type, setType] = useState<VisitType>(fixedType ?? offeredTypes[0] ?? "in_person");
  const forType = useMemo(() => slots.filter((s) => s.consultation_type === type), [slots, type]);
  const days = useMemo(() => {
    const map = new Map<string, PickerSlot[]>();
    for (const s of forType) {
      const k = dayKey.format(new Date(s.starts_at));
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [forType]);

  const [day, setDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const activeDay = day && days.some(([k]) => k === day) ? day : (days[0]?.[0] ?? null);
  const daySlots = days.find(([k]) => k === activeDay)?.[1] ?? [];

  function chooseType(t: VisitType) {
    setType(t);
    setDay(null);
    setSelected(null);
  }

  function confirm() {
    if (!selected) return;
    setError(undefined);
    startTransition(async () => {
      const result = await onSubmit(selected, type, reason);
      if (result && !result.ok) setError(result.error);
    });
  }

  return (
    <div className="grid gap-5">
      {!fixedType && offeredTypes.length > 1 ? (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Visit type</legend>
          <div className="grid grid-cols-2 gap-2">
            {offeredTypes.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={type === t}
                onClick={() => chooseType(t)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-control border px-3 py-2.5 text-sm font-semibold transition-colors",
                  type === t
                    ? "border-teal-600 bg-teal-50 text-teal-700"
                    : "border-line bg-paper hover:border-apricot-300",
                )}
              >
                {t === "online" ? (
                  <Video className="size-4" aria-hidden="true" />
                ) : (
                  <MapPin className="size-4" aria-hidden="true" />
                )}
                {t === "online" ? "Online" : "In the clinic"}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {days.length === 0 ? (
        <div className="flex gap-3 rounded-control bg-apricot-50 px-4 py-4 text-sm text-ink-600">
          <CalendarX2 className="size-5 shrink-0 text-apricot-700" aria-hidden="true" />
          No free {type === "online" ? "online" : "in-clinic"} times in the next two weeks.
        </div>
      ) : (
        <>
          <div>
            <p id="day-label" className="mb-2 text-sm font-semibold">
              Day
            </p>
            <div role="group" aria-labelledby="day-label" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {days.map(([k, list]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === activeDay}
                  onClick={() => {
                    setDay(k);
                    setSelected(null);
                  }}
                  className={cn(
                    "shrink-0 rounded-control border px-3 py-2 text-left text-sm transition-colors",
                    k === activeDay
                      ? "border-teal-600 bg-teal-50 text-teal-700"
                      : "border-line bg-paper hover:border-apricot-300",
                  )}
                >
                  <span className="block font-semibold">{dayLabel.format(new Date(list[0]!.starts_at))}</span>
                  <span className="block text-xs text-ink-600">{list.length} free</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p id="time-label" className="mb-2 text-sm font-semibold">
              Time <span className="font-normal text-ink-600">(Pakistan time)</span>
            </p>
            <div role="radiogroup" aria-labelledby="time-label" className="grid grid-cols-3 gap-2">
              {daySlots.map((s) => (
                <button
                  key={s.starts_at}
                  type="button"
                  role="radio"
                  aria-checked={selected === s.starts_at}
                  onClick={() => setSelected(s.starts_at)}
                  className={cn(
                    "rounded-control border px-2 py-2 text-sm font-semibold whitespace-nowrap tabular-nums transition-colors",
                    selected === s.starts_at
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-line bg-paper hover:border-teal-600 hover:text-teal-700",
                  )}
                >
                  {timeLabel.format(new Date(s.starts_at))}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {askReason ? (
        <div className="grid gap-1.5">
          <Label htmlFor="visit-reason">
            Reason for visit <span className="font-normal text-ink-600">(optional)</span>
          </Label>
          <Textarea
            id="visit-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="For example: follow-up for blood pressure"
          />
        </div>
      ) : null}

      {selected ? (
        <p className="rounded-control bg-teal-50 px-3 py-2 text-sm text-teal-700" aria-live="polite">
          {longLabel.format(new Date(selected))}, {type === "online" ? "online" : (clinicLabel ?? "in the clinic")}
        </p>
      ) : null}
      {beforeSubmit}
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      <Button type="button" size="lg" disabled={!selected || pending} onClick={confirm}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </div>
  );
}
