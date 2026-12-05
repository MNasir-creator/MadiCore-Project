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

describe("clinic date formatting", () => {
  it("reads naturally in Pakistan time", async () => {
    const { formatClinicDateTime, formatClinicDate } = await import("@/lib/format");
    // 05:00 UTC = 10:00 in Asia/Karachi
    expect(formatClinicDateTime("2026-12-18T05:00:00Z").replace(/\s/g, " ")).toMatch(/^Fri,? 18 Dec 2026,? 10:00 am$/i);
    expect(formatClinicDate("2026-12-18T05:00:00Z")).toBe("18 Dec 2026");
  });
});
