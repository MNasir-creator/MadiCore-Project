import { describe, expect, it } from "vitest";
import { createLoginSchema, guestBookingSchema } from "@/lib/validation/guest";

const base = {
  doctorId: "32265177-fa5f-457d-bc17-796f596b82d3",
  doctorSlug: "kamran-malik-005",
  startsAt: "2026-12-18T05:00:00+00:00",
  type: "in_person",
};

describe("guestBookingSchema", () => {
  it("needs a name and a Pakistani mobile, normalised to +92", () => {
    const r = guestBookingSchema.safeParse({ ...base, fullName: "Ali Raza", phone: "0300 123-4567" });
    expect(r.success && r.data.phone).toBe("+923001234567");
  });
  it("rejects missing names and landlines", () => {
    expect(guestBookingSchema.safeParse({ ...base, fullName: " ", phone: "03001234567" }).success).toBe(false);
    expect(guestBookingSchema.safeParse({ ...base, fullName: "Ali", phone: "051 1234567" }).success).toBe(false);
  });
});

describe("createLoginSchema", () => {
  it("requires a valid email and matching passwords of 10+ characters", () => {
    expect(
      createLoginSchema.safeParse({ email: "a@b.pk", password: "long-enough-1", confirmPassword: "long-enough-1" })
        .success,
    ).toBe(true);
    expect(
      createLoginSchema.safeParse({ email: "nope", password: "long-enough-1", confirmPassword: "long-enough-1" })
        .success,
    ).toBe(false);
    expect(createLoginSchema.safeParse({ email: "a@b.pk", password: "short", confirmPassword: "short" }).success).toBe(
      false,
    );
    expect(
      createLoginSchema.safeParse({ email: "a@b.pk", password: "long-enough-1", confirmPassword: "different-12" })
        .success,
    ).toBe(false);
  });
});
