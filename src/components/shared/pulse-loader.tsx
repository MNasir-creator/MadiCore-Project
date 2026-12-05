/** Small ECG stroke that draws itself while content loads. */
export function PulseLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-ink-600">
      <svg viewBox="0 0 120 32" className="h-8 w-28" aria-hidden="true">
        <path
          d="M0 18h34l5-6 4 6h8l5 8 7-24 7 26 4-10h12c3 0 4-5 7-5s4 5 7 5h20"
          fill="none"
          stroke="#1FA971"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="120"
          className="animate-trace"
        />
      </svg>
      <span className="text-sm">{label}…</span>
    </div>
  );
}
