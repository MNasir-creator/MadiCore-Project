"use client";

import { useEffect, useRef } from "react";
import { approach, baseline, beatVoltage, createRhythm, createRng, type Beat } from "@/lib/pulse/waveform";
import { cn } from "@/lib/utils";

interface PulseMonitorProps {
  seed?: number;
  restingBpm?: number;
  peakBpm?: number;
  /** seconds of signal visible across the width */
  window?: number;
  className?: string;
}

const TRACE = "#14915f";
const GLOW = "rgba(31, 169, 113, 0.16)";
const ERASE_GAP = 22;

/**
 * A live ECG sweep on ECG paper. Pointer movement raises the heart rate; stillness lets
 * it settle. Purely decorative: it is not patient data and conveys no clinical meaning.
 */
export function PulseMonitor({
  seed = 1122,
  restingBpm = 66,
  peakBpm = 118,
  window: windowSeconds = 4.2,
  className,
}: PulseMonitorProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bpmRef = useRef<HTMLSpanElement>(null);
  const beatDotRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let buffer = new Float32Array(0);
    let head = 0;
    let simTime = 0;
    let pxPerSec = 1;
    let bpm = restingBpm;
    let activity = 0;
    let lastReadout = 0;

    const rhythm = createRhythm({ seed });
    const noise = createRng(seed ^ 0x5eed);
    let beats: Beat[] = [];

    const ensureBeats = (t: number) => {
      const last = beats[beats.length - 1];
      if (!last || t > last.start + last.rr - 0.3) {
        const beat = rhythm.next(bpm);
        beats.push(beat);
        if (beats.length > 4) beats = beats.slice(-4);
      }
    };

    const sample = (t: number) => {
      ensureBeats(t);
      let v = baseline(t, (noise() - 0.5) * 0.018);
      for (const b of beats) v += beatVoltage(b, t);
      return v;
    };

    const flashBeat = () => {
      const dot = beatDotRef.current;
      if (!dot) return;
      dot.animate(
        [
          { transform: "scale(1.6)", opacity: 1 },
          { transform: "scale(1)", opacity: 0.55 },
        ],
        {
          duration: 380,
          easing: "cubic-bezier(.2,.7,.3,1)",
        },
      );
    };

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buffer = new Float32Array(width).fill(Number.NaN);
      pxPerSec = width / windowSeconds;
      head = 0;
      // Pre-fill one still strip so the monitor is never blank. With motion allowed, the
      // sweep then overwrites it from the left; the erase gap hides the seam.
      for (let x = 0; x < width; x++) {
        simTime += 1 / pxPerSec;
        buffer[x] = sample(simTime);
      }
      if (reduceMotion) head = -1;
      draw();
    };

    const yFor = (v: number) => height * 0.56 - v * height * 0.36;

    const strokeRange = (from: number, to: number) => {
      let started = false;
      for (let x = from; x < to; x++) {
        const v = buffer[x];
        if (Number.isNaN(v)) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(x, yFor(v));
          started = true;
        } else ctx.lineTo(x, yFor(v));
      }
    };

    function draw() {
      ctx!.clearRect(0, 0, width, height);
      ctx!.lineJoin = "round";
      ctx!.lineCap = "round";
      const layers: [string, number][] = [
        [GLOW, 7],
        [TRACE, 2],
      ];
      for (const [color, lw] of layers) {
        ctx!.beginPath();
        if (head < 0) strokeRange(0, width);
        else {
          const h = Math.floor(head);
          strokeRange(Math.min(width, h + ERASE_GAP), width);
          strokeRange(0, h);
        }
        ctx!.strokeStyle = color;
        ctx!.lineWidth = lw;
        ctx!.stroke();
      }
      if (head >= 1) {
        const hx = Math.floor(head) - 1;
        const v = buffer[hx];
        if (!Number.isNaN(v)) {
          const y = yFor(v);
          ctx!.fillStyle = "rgba(31,169,113,0.22)";
          ctx!.beginPath();
          ctx!.arc(hx, y, 8, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.fillStyle = TRACE;
          ctx!.beginPath();
          ctx!.arc(hx, y, 3.2, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
    }

    let raf = 0;
    let running = false;
    let prev = 0;
    let lastFlashed = -1;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000 || 0);
      prev = now;

      activity = approach(activity, 0, dt, 2.6);
      const target = restingBpm + (peakBpm - restingBpm) * Math.min(1, activity);
      bpm = approach(bpm, target, dt, 1.4);

      const advance = dt * pxPerSec;
      const steps = Math.floor(head + advance) - Math.floor(head);
      const startCol = Math.floor(head);
      for (let i = 0; i < steps; i++) {
        const col = (startCol + i) % width;
        simTime += 1 / pxPerSec;
        buffer[col] = sample(simTime);
        for (let g = 1; g <= ERASE_GAP && col + g < width; g++) buffer[col + g] = Number.NaN;
      }
      head = (head + advance) % width;

      // Flash the readout dot as the sweep crosses each R peak.
      for (const b of beats) {
        if (b.start > lastFlashed && b.start + 0.222 <= simTime) {
          lastFlashed = b.start;
          flashBeat();
        }
      }

      if (now - lastReadout > 450 && bpmRef.current) {
        bpmRef.current.textContent = String(Math.round(bpm));
        lastReadout = now;
      }

      draw();
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || reduceMotion) return;
      running = true;
      prev = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    let lastPointer: { x: number; y: number } | null = null;
    const onPointerMove = (e: PointerEvent) => {
      if (lastPointer) {
        const dist = Math.hypot(e.clientX - lastPointer.x, e.clientY - lastPointer.y);
        activity = Math.min(1.25, activity + dist / 900);
      }
      lastPointer = { x: e.clientX, y: e.clientY };
    };
    const onPointerLeave = () => {
      lastPointer = null;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && document.visibilityState === "visible") start();
      else stop();
    });
    io.observe(wrap);

    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());
    document.addEventListener("visibilitychange", onVisibility);
    wrap.addEventListener("pointermove", onPointerMove);
    wrap.addEventListener("pointerleave", onPointerLeave);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      wrap.removeEventListener("pointermove", onPointerMove);
      wrap.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [seed, restingBpm, peakBpm, windowSeconds]);

  return (
    <div className={cn("relative overflow-hidden rounded-panel border border-apricot-200 ecg-paper", className)}>
      <div ref={wrapRef} className="absolute inset-0 touch-pan-y">
        <canvas ref={canvasRef} role="img" aria-label="Animated heartbeat trace. Decorative." className="block" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 right-4 flex items-baseline gap-1.5 rounded-full bg-paper/85 px-3 py-1.5 font-display shadow-panel backdrop-blur-sm"
      >
        <span
          ref={beatDotRef}
          className="mr-0.5 inline-block size-2 self-center rounded-full bg-pulse-500 opacity-60"
        />
        <span ref={bpmRef} className="text-lg font-bold text-ink-900 tabular-nums">
          {restingBpm}
        </span>
        <span className="text-xs text-ink-600">bpm</span>
      </div>
    </div>
  );
}
