import { describe, expect, it } from "vitest";
import { formatClinicTime, formatPKR } from "@/lib/format";

describe("formatting", () => {
  it("displays UTC timestamps in Asia/Karachi (UTC+5)", () => {
    expect(formatClinicTime("2026-12-05T04:00:00Z").replace(/\s/g, " ").toLowerCase()).toMatch(/^9:00 am$/);
  });
  it("formats PKR without decimals", () => {
    expect(formatPKR(2500)).toMatch(/2,500/);
  });
});
