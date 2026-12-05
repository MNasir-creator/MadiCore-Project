# MediCore design system

## Direction

MediCore borrows its look from the most familiar object in cardiology: **ECG paper**. The
"light orangish surface" in the brief is the apricot of a printed ECG strip, with its 1 mm and
5 mm grid. Teal carries actions and trust, and pulse green belongs to the heartbeat. The live
ECG monitor in the landing hero is the product's single bold gesture. Everything else stays
quiet, legible and calm, because people often use a clinic app while anxious or unwell.

### Review against the brief (what changed and why)

- *First idea:* a big hero number ("100+ specialists") with a gradient. That is the default
  SaaS hero. **Changed** to a live, interactive ECG monitor, which is specific to this subject.
- *First idea:* identical rounded cards with the same shadow everywhere. **Changed** to a
  radius and shadow hierarchy: monitors and panels get 24 px, controls 12 px, and status
  chips are pills. Lists are lists, not card grids.
- *First idea:* small all-caps labels above every heading. **Removed.** Headings stand alone,
  and labels appear only where they carry information (status, demo flags).
- *Font choice:* Atkinson Hyperlegible Next, from the Braille Institute, for body text. Its
  letters are built to stay distinct for low-vision readers, which suits a patient audience.
  Schibsted Grotesk sets headlines: a sturdy, newsy grotesque with tight tracking.

## Tokens (`src/app/globals.css`)

| Token | Hex | Use |
|---|---|---|
| `paper` | #FFFFFF | Page background |
| `apricot-50` | #FFF8F1 | Subtle section wash |
| `apricot-100` | #FFF4EA | Surface (ECG paper) |
| `apricot-200` | #FBE2CC | Grid lines, warm borders |
| `teal-600` | #0B6E69 | Primary actions, links (6.1:1 on white) |
| `teal-50` | #E8F4F2 | Selected / info background |
| `pulse-500` | #1FA971 | Heartbeat trace (decorative) |
| `pulse-700` | #157A55 | Success text (5.3:1) |
| `ink-900` | #17302F | Body text and headings |
| `ink-600` | #4E6463 | Secondary text (6.3:1) |
| `line` | #EADFD4 | Neutral borders |
| `coral-600` | #B4402F | Errors and emergency only (5.7:1) |

## Type scale

A modular scale with ratio 1.25 on a 17 px base: 13.6 / 17 / 21.25 / 26.6 / 33.2 / 41.5 / 51.9 / 64.8.
Body line-height 1.6; headings 1.1–1.2 with −0.02em tracking. Line length is capped at about
70 characters (`max-w-prose`).

## Copy rules

Sentence case. Plain verbs ("Book appointment", "Find a doctor"). Errors say what happened
and how to fix it. Demo data always carries its disclaimer. Never imply a diagnosis.

## Quality floor

Visible focus rings (`teal-600`, 2 px offset). Touch targets of at least 44 px. Motion is
disabled under `prefers-reduced-motion`. Layouts work from 360 px up.
