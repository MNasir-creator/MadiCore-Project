import { describe, expect, it } from "vitest";
import {
  DEFAULT_WEIGHTS,
  normaliseWeights,
  qualificationScore,
  rankCandidates,
  scoreCandidate,
  topReasons,
  type MatchCandidate,
  type MatchPreferences,
} from "@/lib/matching/score";

const base: MatchCandidate = {
  doctor_id: "a",
  display_name: "Dr A",
  primary_specialty_slug: "cardiology",
  primary_specialty_name: "Cardiology",
  experience_years: 10,
  public_qualifications: ["MBBS", "FCPS (Cardiology)"],
  is_demo: false,
  demo_rating: null,
  demo_review_count: null,
  verified_rating: null,
  verified_review_count: 0,
  practice_location: "Islamabad, Blue Area",
  consultation_types: ["in_person"],
  next_available_date: "2026-12-07",
};
const prefs: MatchPreferences = {
  specialtyRelevance: new Map([
    ["cardiology", 1],
    ["general-medicine", 0.5],
  ]),
  today: "2026-12-05",
};

describe("normaliseWeights", () => {
  it("keeps the brief's defaults and makes any valid input sum to 1", () => {
    const w = normaliseWeights({
      specialization: 4,
      qualifications: 2,
      experience: 1.5,
      availability: 1,
      feedback: 1,
      location: 0.5,
    });
    expect(Object.values(w).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(w.specialization).toBeCloseTo(0.4);
  });
  it("falls back to defaults for junk", () => {
    expect(normaliseWeights(null)).toEqual(DEFAULT_WEIGHTS);
    expect(normaliseWeights({ specialization: -1 })).toEqual(DEFAULT_WEIGHTS);
    expect(normaliseWeights([1, 2])).toEqual(DEFAULT_WEIGHTS);
  });
  it("treats missing or negative factors as zero", () => {
    const w = normaliseWeights({ specialization: 1, experience: -3 });
    expect(w.specialization).toBe(1);
    expect(w.experience).toBe(0);
  });
});

describe("qualificationScore", () => {
  it("does not count first medical degrees as postgraduate", () => {
    expect(qualificationScore(["MBBS"]).value).toBeLessThan(qualificationScore(["MBBS", "FCPS"]).value);
    expect(qualificationScore(["MD (illustrative)"]).reason).toBe("1 qualification listed");
  });
  it("rewards more postgraduate qualifications, capped at 1", () => {
    expect(qualificationScore(["MBBS", "FCPS", "MRCP", "Fellowship in X"]).value).toBe(1);
    expect(qualificationScore([]).value).toBe(0.2);
    expect(qualificationScore("oops").value).toBe(0.2);
  });
});

describe("scoreCandidate", () => {
  it("returns six explained factors whose points add up to the score", () => {
    const r = scoreCandidate(base, prefs, DEFAULT_WEIGHTS);
    expect(r.factors).toHaveLength(6);
    expect(Math.round(r.factors.reduce((s, f) => s + f.points, 0))).toBe(r.score);
    expect(r.score).toBeGreaterThan(0);
    expect(r.score).toBeLessThanOrEqual(100);
    for (const f of r.factors) expect(f.reason.length).toBeGreaterThan(5);
  });
  it("ranks the main specialty above a related one", () => {
    const gp = {
      ...base,
      doctor_id: "b",
      primary_specialty_slug: "general-medicine",
      primary_specialty_name: "General Medicine",
    };
    const [first] = rankCandidates([gp, base], prefs, DEFAULT_WEIGHTS);
    expect(first!.doctor.doctor_id).toBe("a");
  });
  it("labels demo ratings as illustrative and gives real doctors without reviews a neutral score", () => {
    const demo = scoreCandidate(
      { ...base, is_demo: true, demo_rating: 5, demo_review_count: 100 },
      prefs,
      DEFAULT_WEIGHTS,
    );
    const fb = demo.factors.find((f) => f.factor === "feedback")!;
    expect(fb.illustrative).toBe(true);
    expect(fb.value).toBe(1);
    const real = scoreCandidate(base, prefs, DEFAULT_WEIGHTS).factors.find((f) => f.factor === "feedback")!;
    expect(real.value).toBe(0.5);
    expect(real.illustrative).toBeUndefined();
  });
  it("uses verified reviews only when there are at least three", () => {
    const two = scoreCandidate({ ...base, verified_rating: 5, verified_review_count: 2 }, prefs, DEFAULT_WEIGHTS);
    const three = scoreCandidate({ ...base, verified_rating: 5, verified_review_count: 3 }, prefs, DEFAULT_WEIGHTS);
    expect(two.factors.find((f) => f.factor === "feedback")!.value).toBe(0.5);
    expect(three.factors.find((f) => f.factor === "feedback")!.value).toBe(1);
  });
  it("scores location by city, and ignores it for online visits", () => {
    const loc = (p: Partial<MatchPreferences>, c = base) =>
      scoreCandidate(c, { ...prefs, ...p }, DEFAULT_WEIGHTS).factors.find((f) => f.factor === "location")!.value;
    expect(loc({ city: "Islamabad" })).toBe(1);
    expect(loc({ city: "Rawalpindi" })).toBe(0.4);
    expect(loc({ city: "Rawalpindi", mode: "online" })).toBe(1);
    expect(loc({ city: "Rawalpindi" }, { ...base, practice_location: null })).toBe(0.5);
  });
  it("prefers sooner availability and scores none as zero", () => {
    const av = (d: string | null) =>
      scoreCandidate({ ...base, next_available_date: d }, prefs, DEFAULT_WEIGHTS).factors.find(
        (f) => f.factor === "availability",
      )!;
    expect(av("2026-12-05").value).toBe(1);
    expect(av("2026-12-12").value).toBe(0.5);
    expect(av(null).value).toBe(0);
    expect(av("2026-12-06").reason).toBe("Has hours tomorrow");
  });
  it("is neutral on specialty when no concern was given", () => {
    const r = scoreCandidate(base, { ...prefs, specialtyRelevance: new Map() }, DEFAULT_WEIGHTS);
    expect(r.factors.find((f) => f.factor === "specialization")!.value).toBe(0.5);
  });
  it("follows the weights: all weight on experience ranks the most experienced first", () => {
    const w = normaliseWeights({ experience: 1 });
    const senior = { ...base, doctor_id: "s", experience_years: 30 };
    const ranked = rankCandidates([base, senior], prefs, w);
    expect(ranked[0]!.doctor.doctor_id).toBe("s");
    expect(ranked[0]!.match.score).toBe(100);
  });
  it("breaks ties deterministically", () => {
    const b = { ...base, doctor_id: "b", display_name: "Dr B" };
    const a1 = rankCandidates([b, base], prefs, DEFAULT_WEIGHTS).map((r) => r.doctor.doctor_id);
    const a2 = rankCandidates([base, b], prefs, DEFAULT_WEIGHTS).map((r) => r.doctor.doctor_id);
    expect(a1).toEqual(a2);
  });
  it("summarises the strongest reasons", () => {
    expect(topReasons(scoreCandidate(base, prefs, DEFAULT_WEIGHTS))[0]).toBe(
      "Cardiology is the main specialty for this concern",
    );
  });
});
