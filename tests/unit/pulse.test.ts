import { describe, expect, it } from "vitest";
import { approach, beatVoltage, createRhythm, createRng } from "@/lib/pulse/waveform";

describe("pulse waveform", () => {
  it("is deterministic for a seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("peaks at the R wave", () => {
    const beat = { start: 0, rr: 1, gain: 1 };
    const r = beatVoltage(beat, 0.222);
    expect(r).toBeGreaterThan(0.9);
    expect(beatVoltage(beat, 0.6)).toBeLessThan(r);
    expect(beatVoltage(beat, 5)).toBe(0);
  });

  it("produces RR intervals that track the requested rate with variability", () => {
    const rhythm = createRhythm({ seed: 7 });
    const rrs = Array.from({ length: 30 }, () => rhythm.next(60).rr);
    const mean = rrs.reduce((s, x) => s + x, 0) / rrs.length;
    expect(mean).toBeGreaterThan(0.93);
    expect(mean).toBeLessThan(1.07);
    expect(new Set(rrs.map((x) => x.toFixed(4))).size).toBeGreaterThan(25);
  });

  it("eases toward a target", () => {
    expect(approach(60, 120, 100, 1)).toBeCloseTo(120);
    expect(approach(60, 120, 0, 1)).toBe(60);
  });
});
