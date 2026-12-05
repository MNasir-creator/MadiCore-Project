import { describe, expect, it } from "vitest";
import { CONCERNS } from "@/lib/catalog/concerns";
import { SPECIALIZATIONS, specializationBySlug } from "@/lib/catalog/specializations";
import { matchConcerns, suggestSpecialties } from "@/lib/matching/concern-match";
import { detectEmergency } from "@/lib/matching/emergency";

describe("catalog integrity", () => {
  it("has the 20 required specialties with unique slugs", () => {
    expect(SPECIALIZATIONS).toHaveLength(20);
    expect(new Set(SPECIALIZATIONS.map((s) => s.slug)).size).toBe(20);
  });
  it("only maps concerns to known specialties with weights in (0, 1]", () => {
    for (const c of CONCERNS) {
      for (const [slug, w] of Object.entries(c.specialties)) {
        expect(specializationBySlug.has(slug), `${c.slug} → ${slug}`).toBe(true);
        expect(w).toBeGreaterThan(0);
        expect(w).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("matchConcerns", () => {
  it("maps recurring headaches to neurology first", () => {
    const s = suggestSpecialties(matchConcerns("I have been experiencing recurring headaches."));
    expect(s[0]?.specialization.slug).toBe("neurology");
    expect(s.map((x) => x.specialization.slug)).toContain("general-medicine");
  });
  it("matches on word boundaries", () => {
    // "ear" must not match inside "years"
    expect(matchConcerns("pain for two years").map((c) => c.slug)).not.toContain("ear-nose-throat");
  });
  it("combines several concerns", () => {
    const slugs = matchConcerns("knee pain and acidity").map((c) => c.slug);
    expect(slugs).toEqual(expect.arrayContaining(["joints", "digestive"]));
  });
  it("returns nothing for empty or unrelated text", () => {
    expect(matchConcerns("")).toEqual([]);
    expect(suggestSpecialties(matchConcerns("hello there"))).toEqual([]);
  });
});

describe("detectEmergency", () => {
  it.each(["I have chest pain", "sudden weakness on one side", "my father can't breathe", "thinking of suicide"])(
    "flags %s",
    (t) => expect(detectEmergency(t)).toBe(true),
  );
  it("does not flag routine concerns", () => {
    expect(detectEmergency("mild headache for a week")).toBe(false);
  });
});
