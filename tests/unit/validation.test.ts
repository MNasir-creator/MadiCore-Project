import { describe, expect, it } from "vitest";
import { doctorApplicationSchema, loginSchema, patientRegistrationSchema } from "@/lib/validation/auth";
import { pkPhone } from "@/lib/validation/common";
import { contactSchema } from "@/lib/validation/contact";

const validPatient = {
  fullName: "Ayesha Khan",
  email: "Ayesha@Example.com ",
  phone: "0300 1234567",
  dateOfBirth: "1994-03-12",
  password: "correct horse battery",
  confirmPassword: "correct horse battery",
  acceptTerms: true,
};

describe("pkPhone", () => {
  it.each(["03001234567", "0300-1234567", "+923001234567", "00923001234567"])("accepts %s", (v) => {
    expect(pkPhone.parse(v)).toBe("+923001234567");
  });
  it.each(["12345", "0400 1234567", "+44 7700 900123"])("rejects %s", (v) => {
    expect(pkPhone.safeParse(v).success).toBe(false);
  });
});

describe("patientRegistrationSchema", () => {
  it("normalises email and phone", () => {
    const out = patientRegistrationSchema.parse(validPatient);
    expect(out.email).toBe("ayesha@example.com");
    expect(out.phone).toBe("+923001234567");
  });

  it("requires matching passwords", () => {
    const r = patientRegistrationSchema.safeParse({ ...validPatient, confirmPassword: "different password" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("rejects short passwords and future birth dates", () => {
    expect(
      patientRegistrationSchema.safeParse({ ...validPatient, password: "short", confirmPassword: "short" }).success,
    ).toBe(false);
    expect(patientRegistrationSchema.safeParse({ ...validPatient, dateOfBirth: "2999-01-01" }).success).toBe(false);
  });

  it("requires accepting the terms", () => {
    expect(patientRegistrationSchema.safeParse({ ...validPatient, acceptTerms: false }).success).toBe(false);
  });

  it("has no role field, so a client cannot request a role", () => {
    const out = patientRegistrationSchema.parse({ ...validPatient, role: "admin" });
    expect(out).not.toHaveProperty("role");
  });
});

describe("doctorApplicationSchema", () => {
  const base = {
    fullName: "Dr Bilal Ahmed",
    email: "bilal@example.com",
    phone: "03211234567",
    professionalTitle: "Consultant Neurologist",
    specialization: "neurology",
    qualifications: "MBBS\nFCPS (Neurology)",
    institution: "Example Medical College",
    trainingCountry: "Pakistan",
    practiceCountry: "Pakistan",
    experienceYears: "12",
    licenseNumber: "PMDC-12345",
    password: "a long enough password",
    confirmPassword: "a long enough password",
    attest: true,
  };
  it("coerces experience to a number", () => {
    expect(doctorApplicationSchema.parse(base).experienceYears).toBe(12);
  });
  it("rejects negative experience", () => {
    expect(doctorApplicationSchema.safeParse({ ...base, experienceYears: "-1" }).success).toBe(false);
  });
});

describe("loginSchema and contactSchema", () => {
  it("validates login", () => {
    expect(loginSchema.safeParse({ email: "x@y.pk", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "x@y.pk", password: "p" }).success).toBe(true);
  });
  it("validates contact messages", () => {
    expect(contactSchema.safeParse({ name: "Ali", email: "a@b.pk", topic: "billing", message: "short" }).success).toBe(
      false,
    );
  });
});
