import { describe, expect, it } from "vitest";
import { canEnterPortal, homePathFor, safeNextPath, type AuthContext } from "@/lib/auth/redirects";
import { friendlyAuthError } from "@/lib/auth/errors";

const base: AuthContext = {
  userId: "u",
  fullName: "Test",
  accountStatus: "active",
  roles: [],
  patientId: null,
  doctorId: null,
  applicationStatus: null,
};

describe("safeNextPath", () => {
  it.each(["/patient/dashboard", "/find-doctor?q=headache"])("keeps %s", (p) => expect(safeNextPath(p)).toBe(p));
  it.each(["//evil.example", "https://evil.example", "/\\evil.example", "evil", "/a\r\nSet-Cookie: x"])(
    "rejects %s",
    (p) => expect(safeNextPath(p, "/home")).toBe("/home"),
  );
  it("falls back when empty", () => expect(safeNextPath(null, "/x")).toBe("/x"));
});

describe("homePathFor", () => {
  it("sends patients to the patient portal", () => {
    expect(homePathFor({ ...base, roles: ["patient"], patientId: "p" })).toBe("/patient/dashboard");
  });
  it("sends pending applicants to their application", () => {
    expect(homePathFor({ ...base, applicationStatus: "pending_verification" })).toBe("/application");
  });
  it("sends approved doctors to the doctor portal", () => {
    expect(homePathFor({ ...base, roles: ["doctor"], doctorId: "d", applicationStatus: "approved" })).toBe(
      "/doctor/dashboard",
    );
  });
  it("prefers the admin workspace for staff", () => {
    expect(homePathFor({ ...base, roles: ["admin", "patient"] })).toBe("/admin/dashboard");
  });
  it("blocks suspended accounts", () => {
    expect(homePathFor({ ...base, roles: ["admin"], accountStatus: "suspended" })).toBe(
      "/login?error=account_inactive",
    );
  });
});

describe("canEnterPortal", () => {
  const patient = { ...base, roles: ["patient" as const], patientId: "p" };
  it("patient cannot enter doctor or admin portals", () => {
    expect(canEnterPortal(patient, "patient")).toBe(true);
    expect(canEnterPortal(patient, "doctor")).toBe(false);
    expect(canEnterPortal(patient, "admin")).toBe(false);
  });
  it("pending applicant cannot use doctor privileges", () => {
    expect(canEnterPortal({ ...base, applicationStatus: "pending_verification" }, "doctor")).toBe(false);
  });
  it("doctor role without a verified doctor record is refused", () => {
    expect(canEnterPortal({ ...base, roles: ["doctor"] }, "doctor")).toBe(false);
  });
  it("suspended admin is refused", () => {
    expect(canEnterPortal({ ...base, roles: ["admin"], accountStatus: "suspended" }, "admin")).toBe(false);
  });
});

describe("friendlyAuthError", () => {
  it("does not reveal whether an email exists", () => {
    expect(friendlyAuthError("Invalid login credentials")).toBe("Email or password is incorrect.");
  });
  it("explains email sending timeouts", () => {
    expect(friendlyAuthError("context deadline exceeded", "request_timeout")).toMatch(/confirmation email/);
  });
  it("explains undeliverable email addresses", () => {
    expect(friendlyAuthError("Email address is invalid", "email_address_invalid")).toMatch(/can't send email/);
  });
});
