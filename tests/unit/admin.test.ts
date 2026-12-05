import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { allowedAdminSlugs } from "@/lib/navigation";

describe("csv", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("Khan, Esha")).toBe('"Khan, Esha"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(2500)).toBe("2500");
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+923001234567")).toBe("'+923001234567");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe("-5");
  });
  it("writes a BOM, header and CRLF rows", () => {
    expect(toCsv(["A", "B"], [[1, "x"]])).toBe("﻿A,B\r\n1,x\r\n");
  });
});

describe("allowedAdminSlugs", () => {
  it("gives admins everything", () => {
    expect(allowedAdminSlugs(["admin"])).toEqual([
      "dashboard",
      "doctors",
      "patients",
      "appointments",
      "inventory",
      "billing",
      "analytics",
      "reports",
      "settings",
    ]);
  });
  it("limits reception and pharmacy", () => {
    expect(allowedAdminSlugs(["receptionist"])).toEqual(["dashboard", "patients", "appointments", "billing"]);
    expect(allowedAdminSlugs(["pharmacist"])).toEqual(["dashboard", "inventory"]);
    expect(allowedAdminSlugs(["patient"])).toEqual(["dashboard"]);
  });
});
