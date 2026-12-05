import "server-only";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export interface PrescriptionPdfData {
  number: string;
  status: "finalized" | "void";
  finalizedAt: string;
  patientName: string;
  patientAge: number | null;
  patientGender: string | null;
  doctorName: string;
  doctorTitle: string;
  diagnosis: string | null;
  instructions: string | null;
  items: {
    medicine: string;
    dosage: string;
    frequency: string;
    route: string;
    duration: string;
    instructions: string | null;
  }[];
}

const TEAL = rgb(0.05, 0.45, 0.42);
const INK = rgb(0.12, 0.13, 0.14);
const MUTED = rgb(0.38, 0.4, 0.42);
const LINE = rgb(0.88, 0.85, 0.8);

/** Standard PDF fonts only cover Latin-1; anything else is replaced rather than crashing. */
export function pdfSafe(text: string) {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[\r\t]/g, " ")
    .replace(/[^\n\x20-\x7E\xA0-\xFF]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const para of pdfSafe(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) line = next;
      else {
        if (line) lines.push(line);
        line = word;
        while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
          let cut = line.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(line.slice(0, cut), size) > width) cut--;
          lines.push(line.slice(0, cut));
          line = line.slice(cut);
        }
      }
    }
    lines.push(line);
  }
  return lines;
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export async function renderPrescriptionPdf(d: PrescriptionPdfData) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Prescription ${d.number}`);
  pdf.setProducer("MediCore");
  pdf.setCreator("MediCore");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28;
  const H = 841.89; // A4
  const M = 48;
  const inner = W - 2 * M;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;

  const ensure = (needed: number) => {
    if (y - needed < M + 60) {
      page = pdf.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (
    s: string,
    opts: { x?: number; size?: number; font?: PDFFont; color?: typeof INK; width?: number } = {},
  ) => {
    const size = opts.size ?? 10.5;
    const font = opts.font ?? regular;
    for (const line of wrap(s, font, size, opts.width ?? inner)) {
      ensure(size + 4);
      page.drawText(line, { x: opts.x ?? M, y: y - size, size, font, color: opts.color ?? INK });
      y -= size + 4;
    }
  };
  const rule = () => {
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.75, color: LINE });
    y -= 12;
  };

  // Header
  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: TEAL });
  text("MediCore", { size: 20, font: bold, color: TEAL });
  text("Community clinic · Islamabad and Rawalpindi", { size: 9.5, color: MUTED });
  y -= 6;
  rule();

  text("PRESCRIPTION", { size: 9, font: bold, color: MUTED });
  text(d.number, { size: 14, font: bold });
  text(`Finalised ${dateFmt.format(new Date(d.finalizedAt))} (Pakistan time)`, { size: 9.5, color: MUTED });
  y -= 8;

  const colW = inner / 2 - 8;
  const top = y;
  text("Patient", { size: 9, font: bold, color: MUTED, width: colW });
  text(d.patientName, { size: 11.5, font: bold, width: colW });
  const meta = [d.patientAge != null ? `${d.patientAge} years` : null, d.patientGender].filter(Boolean).join(", ");
  if (meta) text(meta, { size: 10, width: colW });
  const leftEnd = y;
  y = top;
  text("Prescriber", { x: M + inner / 2, size: 9, font: bold, color: MUTED, width: colW });
  text(d.doctorName, { x: M + inner / 2, size: 11.5, font: bold, width: colW });
  text(d.doctorTitle, { x: M + inner / 2, size: 10, width: colW });
  y = Math.min(y, leftEnd) - 8;
  rule();

  if (d.diagnosis) {
    text("Diagnosis", { size: 9, font: bold, color: MUTED });
    text(d.diagnosis);
    y -= 8;
  }

  text("Medicines", { size: 9, font: bold, color: MUTED });
  y -= 2;
  d.items.forEach((item, i) => {
    ensure(48);
    text(`${i + 1}.  ${item.medicine}`, { size: 11.5, font: bold });
    text(`${item.dosage} · ${item.frequency} · ${item.route} · for ${item.duration}`, { x: M + 16, width: inner - 16 });
    if (item.instructions) text(item.instructions, { x: M + 16, width: inner - 16, color: MUTED });
    y -= 6;
  });

  if (d.instructions) {
    y -= 4;
    text("Instructions", { size: 9, font: bold, color: MUTED });
    text(d.instructions);
  }

  // Footer on every page
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M + 34 }, end: { x: W - M, y: M + 34 }, thickness: 0.75, color: LINE });
    p.drawText(pdfSafe(`Finalised electronically by ${d.doctorName}. Generated by MediCore, an academic project.`), {
      x: M,
      y: M + 20,
      size: 8,
      font: regular,
      color: MUTED,
    });
    p.drawText("Confirm with the clinic before dispensing. Not for emergencies: call 1122.", {
      x: M,
      y: M + 9,
      size: 8,
      font: regular,
      color: MUTED,
    });
    p.drawText(`Page ${i + 1} of ${pages.length}`, { x: W - M - 60, y: M + 9, size: 8, font: regular, color: MUTED });
    if (d.status === "void") {
      p.drawText("VOID", {
        x: 150,
        y: 380,
        size: 140,
        font: bold,
        color: rgb(0.8, 0.25, 0.2),
        opacity: 0.18,
        rotate: degrees(35),
      });
    }
  });

  return pdf.save();
}
