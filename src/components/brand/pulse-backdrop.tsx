"use client";

import { useEffect, useRef } from "react";
import { approach, baseline, beatVoltage, createRhythm, createRng, type Beat } from "@/lib/pulse/waveform";
import { cn } from "@/lib/utils";

interface PulseBackdropProps {
  seed?: number;
  restingBpm?: number;
  peakBpm?: number;
  /** vertical position of the isoelectric line, 0 = top, 1 = bottom */
  baselineAt?: number;
  /** R-peak height as a fraction of the height */
  amplitude?: number;
  className?: string;
}

const ERASE_GAP = 36;

/**
 * A full-width heartbeat sweeping behind a section. Fills its positioned parent and never takes
 * pointer events, so the content on top stays fully usable. Moving the pointer anywhere over the
 * parent raises the rate; stillness lets it settle. Decorative only: it is not patient data.
 */
export function PulseBackdrop({
  seed = 1122,
  restingBpm = 64,
  peakBpm = 124,
  baselineAt = 0.68,
  amplitude = 0.32,
  className,
}: PulseBackdropProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bpmRef = useRef<HTMLSpanElement>(null);
  const heartRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const host = wrap?.parentElement;
    if (!wrap || !canvas || !host) return;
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
    let fade: CanvasGradient | null = null;
    let soft: CanvasGradient | null = null;

    const rhythm = createRhythm({ seed });
    const noise = createRng(seed ^ 0x5eed);
    let beats: Beat[] = [];

    const sample = (t: number) => {
      const last = beats[beats.length - 1];
      if (!last || t > last.start + last.rr - 0.3) {
        beats.push(rhythm.next(bpm));
        if (beats.length > 4) beats = beats.slice(-4);
      }
      let v = baseline(t, (noise() - 0.5) * 0.014);
      for (const b of beats) v += beatVoltage(b, t);
      return v;
    };

    const beat = () => {
      heartRef.current?.animate(
        [
          { transform: "scale(1.35)", opacity: 1 },
          { transform: "scale(1)", opacity: 0.85 },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" },
      );
    };

    // Peak height in px, capped so tall phone layouts don't get towering spikes.
    let amp = 1;
    const yFor = (v: number) => height * baselineAt - v * amp;
    const yEcho = (v: number) => height * baselineAt + amp * 0.32 - v * amp * 0.38;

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
      // About one beat per 190px, so wide screens show more beats rather than stretched ones.
      pxPerSec = Math.max(150, Math.min(240, width / 7));
      amp = Math.min(height * amplitude, width < 640 ? 120 : 240);
      buffer = new Float32Array(width).fill(Number.NaN);
      head = 0;
      for (let x = 0; x < width; x++) {
        simTime += 1 / pxPerSec;
        buffer[x] = sample(simTime);
      }
      if (reduceMotion) head = -1;

      // Orange along the line, fading out at both edges.
      fade = ctx.createLinearGradient(0, 0, width, 0);
      fade.addColorStop(0, "rgba(255,178,122,0)");
      fade.addColorStop(0.12, "rgba(255,154,82,0.85)");
      fade.addColorStop(0.5, "rgba(249,122,43,1)");
      fade.addColorStop(0.88, "rgba(232,99,26,0.9)");
      fade.addColorStop(1, "rgba(232,99,26,0)");
      soft = ctx.createLinearGradient(0, 0, width, 0);
      soft.addColorStop(0, "rgba(249,122,43,0)");
      soft.addColorStop(0.2, "rgba(249,122,43,0.16)");
      soft.addColorStop(0.8, "rgba(249,122,43,0.16)");
      soft.addColorStop(1, "rgba(249,122,43,0)");
      draw();
    };

    const path = (y: (v: number) => number) => {
      ctx.beginPath();
      const run = (from: number, to: number) => {
        let started = false;
        for (let x = from; x < to; x++) {
          const v = buffer[x]!;
          if (Number.isNaN(v)) {
            started = false;
            continue;
          }
          if (started) ctx.lineTo(x, y(v));
          else {
            ctx.moveTo(x, y(v));
            started = true;
          }
        }
      };
      if (head < 0) run(0, width);
      else {
        const h = Math.floor(head);
        run(Math.min(width, h + ERASE_GAP), width);
        run(0, h);
      }
    };

    function draw() {
      ctx!.clearRect(0, 0, width, height);
      ctx!.lineJoin = "round";
      ctx!.lineCap = "round";

      // Faint echo underneath for depth
      path(yEcho);
      ctx!.strokeStyle = soft!;
      ctx!.lineWidth = 1.5;
      ctx!.stroke();

      // Main trace: wide halo, inner glow, bright core
      path(yFor);
      const layers: [string | CanvasGradient, number, number][] = [
        ["rgba(249,122,43,0.07)", 22, 1],
        ["rgba(249,122,43,0.16)", 9, 1],
        [fade!, 3, 1],
      ];
      for (const [style, lw] of layers) {
        ctx!.strokeStyle = style;
        ctx!.lineWidth = lw;
        ctx!.stroke();
      }

      // Glowing sweep head
      if (head >= 1) {
        const hx = Math.floor(head) - 1;
        const v = buffer[hx]!;
        if (!Number.isNaN(v)) {
          const y = yFor(v);
          const halo = ctx!.createRadialGradient(hx, y, 0, hx, y, 46);
          halo.addColorStop(0, "rgba(255,154,82,0.55)");
          halo.addColorStop(1, "rgba(255,154,82,0)");
          ctx!.fillStyle = halo;
          ctx!.beginPath();
          ctx!.arc(hx, y, 46, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.fillStyle = "#fff";
          ctx!.beginPath();
          ctx!.arc(hx, y, 3.4, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.strokeStyle = "#f97a2b";
          ctx!.lineWidth = 2;
          ctx!.stroke();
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
      bpm = approach(bpm, restingBpm + (peakBpm - restingBpm) * Math.min(1, activity), dt, 1.4);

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

      for (const b of beats) {
        if (b.start > lastFlashed && b.start + 0.222 <= simTime) {
          lastFlashed = b.start;
          beat();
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
      if (lastPointer)
        activity = Math.min(1.25, activity + Math.hypot(e.clientX - lastPointer.x, e.clientY - lastPointer.y) / 1100);
      lastPointer = { x: e.clientX, y: e.clientY };
    };
    const onPointerLeave = () => (lastPointer = null);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    const io = new IntersectionObserver(([entry]) =>
      entry?.isIntersecting && document.visibilityState === "visible" ? start() : stop(),
    );
    io.observe(wrap);
    const onVisibility = () => (document.visibilityState === "visible" ? start() : stop());
    document.addEventListener("visibilitychange", onVisibility);
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerleave", onPointerLeave);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [seed, restingBpm, peakBpm, baselineAt, amplitude]);

  return (
    <>
      <div ref={wrapRef} aria-hidden="true" className={cn("pointer-events-none absolute inset-0", className)}>
        <canvas ref={canvasRef} className="block" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-5 right-5 z-10 hidden items-center gap-2 rounded-full border border-sun-100 bg-paper/80 px-3.5 py-1.5 font-display shadow-panel backdrop-blur-md sm:flex"
      >
        <span ref={heartRef} className="inline-block text-sun-500">
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor">
            <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" />
          </svg>
        </span>
        <span ref={bpmRef} className="text-lg font-bold text-ink-900 tabular-nums">
          {restingBpm}
        </span>
        <span className="text-xs font-semibold text-ink-600">bpm</span>
      </div>
    </>
  );
}
