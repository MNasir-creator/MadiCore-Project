import { siteConfig } from "@/lib/site";

/**
 * All timestamps are stored in UTC. Clinic scheduling and display use Asia/Karachi
 * (UTC+5, no daylight saving). These helpers centralise that conversion.
 */
const dateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: siteConfig.timezone,
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateOnly = new Intl.DateTimeFormat("en-GB", {
  timeZone: siteConfig.timezone,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const timeOnly = new Intl.DateTimeFormat("en-PK", {
  timeZone: siteConfig.timezone,
  hour: "numeric",
  minute: "2-digit",
});

const pkr = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  maximumFractionDigits: 0,
});

export function formatClinicDateTime(value: Date | string) {
  return dateTime.format(new Date(value));
}

export function formatClinicDate(value: Date | string) {
  return dateOnly.format(new Date(value));
}

export function formatClinicTime(value: Date | string) {
  return timeOnly.format(new Date(value));
}

/** Formats a PKR amount, e.g. 2500 → "Rs 2,500". */
export function formatPKR(amount: number) {
  return pkr.format(amount);
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Today's date in Asia/Karachi as YYYY-MM-DD. */
export function clinicToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: siteConfig.timezone }).format(now);
}

/** Day of week (0 = Sunday) for a YYYY-MM-DD calendar date. */
export function dayOfWeek(isoDate: string) {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** "Today", "Tomorrow" or "Mon 7 Dec" for a YYYY-MM-DD date relative to clinic today. */
export function formatNextAvailable(isoDate: string, today = clinicToday()) {
  const diff = Math.round((Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/** "09:00" → "9:00 am" */
export function formatClockTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const hour = ((h! + 11) % 12) + 1;
  return `${hour}:${String(m).padStart(2, "0")} ${h! < 12 ? "am" : "pm"}`;
}

const monthYear = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** "2024-01-01" → "Jan 2024" */
export function formatMonthYear(isoDate: string) {
  return monthYear.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`));
}
