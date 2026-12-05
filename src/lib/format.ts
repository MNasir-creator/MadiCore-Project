import { siteConfig } from "@/lib/site";

/**
 * All timestamps are stored in UTC. Clinic scheduling and display use Asia/Karachi
 * (UTC+5, no daylight saving). These helpers centralise that conversion.
 */
const dateTime = new Intl.DateTimeFormat("en-PK", {
  timeZone: siteConfig.timezone,
  dateStyle: "medium",
  timeStyle: "short",
});

const dateOnly = new Intl.DateTimeFormat("en-PK", {
  timeZone: siteConfig.timezone,
  dateStyle: "medium",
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
