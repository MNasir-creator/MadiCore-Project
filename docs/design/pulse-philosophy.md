# Sinus Rhythm — the algorithmic philosophy behind MediCore's pulse

*Written with the algorithmic-art method: a philosophy first, then a seeded algorithm that
expresses it. Implemented in `src/components/brand/pulse-backdrop.tsx (a full-width orange trace behind the home hero)` and
`src/lib/pulse/waveform.ts`.*

**Sinus Rhythm** treats a heartbeat as a process, never a drawing. Nothing in the trace is a
stored image or a looping GIF: each beat is synthesised the moment the sweep reaches it, from
five Gaussian deflections — the P, Q, R, S and T waves — summed onto a baseline. Their
amplitudes, widths and offsets are the whole vocabulary. The meticulously tuned ratios between
them, refined beat by beat until the waveform reads as unmistakably cardiac to a clinician's
eye, are what make the line feel alive rather than decorative.

A healthy heart is not a metronome. The interval between beats breathes: it shortens on
inhalation and lengthens on exhalation — respiratory sinus arrhythmia — and carries a small,
irreducible jitter. The algorithm models both: a slow sinusoid at a resting respiratory rate
modulates every R-to-R interval, and a seeded pseudo-random generator adds per-beat variation
to timing and amplitude. Because the generator is seeded, the same seed always produces the
same rhythm. Determinism and life are not opposites here; the craft is in letting a fixed seed
still feel unrepeatable.

The heart answers the person watching it. Pointer movement over the monitor adds "activity",
which raises the target rate; stillness lets it relax back to rest. The rate never jumps — it
eases through a first-order response, the way a real heart rate settles. As the rate climbs,
the T wave moves closer to the QRS complex in proportion to the square root of the interval,
a quiet nod to how clinicians correct the QT interval for heart rate. Most visitors will only
feel that the beat "tightens up"; those who read ECGs will recognise the physiology.

Rendering follows the bedside monitor, not the cinema. A write-head sweeps left to right
across apricot ECG paper (5 mm major and 1 mm minor squares, the colour that gives MediCore
its warm surface), overwriting the previous pass and leaving a short erase gap ahead of
itself. The trace is drawn twice — a soft, wide stroke for luminance and a crisp core — so it
glows without blur filters. Every frame costs one path per layer over a per-column ring
buffer: a painstakingly optimised implementation that pauses when off-screen or when the tab
is hidden.

Restraint is part of the craft. For people who ask the system to reduce motion, the monitor
renders a single still strip of three beats. The rhythm is MediCore's one bold gesture; the
rest of the interface stays quiet so the pulse can mean something: healthcare, connected.
