/**
 * Sinus Rhythm — seeded ECG synthesis. See docs/design/pulse-philosophy.md.
 *
 * Pure functions only: no DOM, no time source. The canvas component drives them.
 * Decorative visual only; it does not represent any patient's data.
 */

/** mulberry32: tiny, fast, seedable PRNG returning floats in [0, 1). */
export function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Deflection {
  /** seconds after beat onset (at 60 bpm) */
  at: number;
  /** gaussian sigma in seconds */
  width: number;
  /** relative amplitude, R = 1 */
  amp: number;
  /** whether timing scales with sqrt(RR) — repolarisation (T) does, depolarisation doesn't */
  ratesensitive: boolean;
}

/** P, Q, R, S, T. Ratios tuned by eye against lead II strips. */
export const DEFLECTIONS: readonly Deflection[] = [
  { at: 0.09, width: 0.022, amp: 0.12, ratesensitive: false }, // P
  { at: 0.2, width: 0.008, amp: -0.11, ratesensitive: false }, // Q
  { at: 0.222, width: 0.0105, amp: 1.0, ratesensitive: false }, // R
  { at: 0.246, width: 0.011, amp: -0.24, ratesensitive: false }, // S
  { at: 0.47, width: 0.048, amp: 0.3, ratesensitive: true }, // T
];

export interface Beat {
  /** onset time in seconds */
  start: number;
  /** R-to-R interval that produced this beat, seconds */
  rr: number;
  /** per-beat amplitude multiplier */
  gain: number;
}

/**
 * Voltage contributed by one beat at time t (seconds). The T wave shifts with
 * sqrt(RR), echoing Bazett's QT correction: faster hearts repolarise sooner.
 */
export function beatVoltage(beat: Beat, t: number): number {
  const dt = t - beat.start;
  if (dt < -0.05 || dt > 1.2) return 0;
  const qtScale = Math.sqrt(Math.max(0.3, beat.rr));
  let v = 0;
  for (const d of DEFLECTIONS) {
    const centre = d.ratesensitive ? 0.22 + (d.at - 0.22) * qtScale : d.at;
    const x = (dt - centre) / d.width;
    v += d.amp * Math.exp(-0.5 * x * x);
  }
  return v * beat.gain;
}

export interface RhythmOptions {
  seed: number;
  /** breaths per minute driving respiratory sinus arrhythmia */
  respiratoryRate?: number;
  /** fraction of RR modulated by breathing (0.04 ≈ 4%) */
  rsaDepth?: number;
  /** fraction of RR randomly jittered per beat */
  jitter?: number;
}

/**
 * Generates beats on demand. Call `next(bpm)` to schedule the beat after the last one.
 */
export function createRhythm({ seed, respiratoryRate = 14, rsaDepth = 0.045, jitter = 0.025 }: RhythmOptions) {
  const rand = createRng(seed);
  const breathHz = respiratoryRate / 60;
  let last: Beat | null = null;

  return {
    next(bpm: number): Beat {
      const base = 60 / Math.min(180, Math.max(40, bpm));
      const start = last ? last.start + last.rr : 0.35;
      const breathing = Math.sin(2 * Math.PI * breathHz * start);
      const rr = base * (1 - rsaDepth * breathing + jitter * (rand() * 2 - 1));
      const gain = 0.93 + rand() * 0.12;
      last = { start, rr, gain };
      return last;
    },
    reset() {
      last = null;
    },
  };
}

/** Low-frequency baseline wander plus a little seeded noise. */
export function baseline(t: number, noise: number) {
  return 0.025 * Math.sin(2 * Math.PI * 0.21 * t) + 0.012 * Math.sin(2 * Math.PI * 0.07 * t + 1.3) + noise;
}

/** Eases current toward target with time constant tau (seconds). */
export function approach(current: number, target: number, dt: number, tau: number) {
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}
