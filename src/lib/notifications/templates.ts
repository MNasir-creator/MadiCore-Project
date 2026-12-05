/**
 * Email and SMS wording for queued notifications. Deliberately brief: no diagnoses, medicines,
 * message text or other clinical detail ever leaves the platform by email or SMS. People sign in
 * to read the details.
 */

export interface TemplateContext {
  recipientName: string | null;
  appointmentStartsAt: string | null;
  doctorName: string | null;
  /** path inside the site, e.g. /patient/messages?c=… */
  link: string | null;
  siteUrl: string;
}

export interface RenderedMessage {
  subject: string;
  text: string;
  html: string;
  sms: string;
}

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi",
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(iso))
    : null;

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Only same-site paths are ever linked. */
export function safeLink(path: string | null, fallback: string) {
  return path && path.startsWith("/") && !path.startsWith("//") && !/[\r\n]/.test(path) ? path : fallback;
}

interface Spec {
  subject: string;
  line: string;
  path: string;
  cta: string;
}

function spec(key: string, ctx: TemplateContext): Spec {
  const t = when(ctx.appointmentStartsAt);
  const at = t ? ` on ${t} (Pakistan time)` : "";
  const dr = ctx.doctorName ? ` with ${ctx.doctorName}` : "";
  switch (key) {
    case "appointment_requested":
      return {
        subject: "Appointment request received",
        line: `We've received your appointment request${dr}${at}. You'll hear from us once the doctor confirms it.`,
        path: "/patient/appointments",
        cta: "View appointment",
      };
    case "appointment_confirmed":
      return {
        subject: "Appointment confirmed",
        line: `Your appointment${dr}${at} is confirmed.`,
        path: "/patient/appointments",
        cta: "View appointment",
      };
    case "appointment_rescheduled":
      return {
        subject: "Appointment moved",
        line: `Your appointment${dr} has been moved${t ? ` to ${t} (Pakistan time)` : ""}.`,
        path: "/patient/appointments",
        cta: "View appointment",
      };
    case "appointment_cancelled":
      return {
        subject: "Appointment cancelled",
        line: `Your appointment${dr}${at} has been cancelled.`,
        path: "/patient/appointments",
        cta: "View appointments",
      };
    case "doctor_new_request":
      return {
        subject: "New appointment request",
        line: `You have a new appointment request${at}.`,
        path: "/doctor/dashboard",
        cta: "Review request",
      };
    case "appointment_rescheduled_doctor":
      return {
        subject: "A patient moved an appointment",
        line: `A patient has moved their appointment${t ? ` to ${t} (Pakistan time)` : ""}.`,
        path: "/doctor/appointments",
        cta: "Open calendar",
      };
    case "appointment_cancelled_doctor":
      return {
        subject: "Appointment cancelled",
        line: `An appointment${at} has been cancelled.`,
        path: "/doctor/appointments",
        cta: "Open calendar",
      };
    case "prescription_ready":
      return {
        subject: "New prescription available",
        line: `${ctx.doctorName ?? "Your doctor"} has issued a prescription for you.`,
        path: "/patient/prescriptions",
        cta: "View prescription",
      };
    case "prescription_void":
      return {
        subject: "Prescription withdrawn",
        line: `${ctx.doctorName ?? "Your doctor"} has withdrawn a prescription. Please don't use it; sign in for details.`,
        path: "/patient/prescriptions",
        cta: "View prescriptions",
      };
    case "chat_message":
      return {
        subject: "You have a new message",
        line: "You have a new message on MediCore.",
        path: "/patient/messages",
        cta: "Read message",
      };
    default:
      return { subject: "Update from MediCore", line: "You have a new update on MediCore.", path: "/", cta: "Sign in" };
  }
}

export function renderTemplate(key: string, ctx: TemplateContext): RenderedMessage {
  const s = spec(key, ctx);
  const url = new URL(safeLink(ctx.link, s.path), ctx.siteUrl).toString();
  const hello = ctx.recipientName ? `Hello ${ctx.recipientName.split(" ")[0]},` : "Hello,";
  const footer =
    "This is an automatic message from MediCore. For your privacy we never include medical details in emails. In an emergency, call 1122.";
  const text = `${hello}\n\n${s.line}\n\n${s.cta}: ${url}\n\n${footer}`;
  const html = `<!doctype html><html><body style="margin:0;background:#fff8f1;font-family:Arial,Helvetica,sans-serif;color:#17302f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #eadfd4;border-radius:16px">
<tr><td style="height:6px;background:#f97a2b;border-radius:16px 16px 0 0"></td></tr>
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:bold;color:#0b6e69">MediCore</td></tr>
<tr><td style="padding:8px 28px;font-size:16px;line-height:1.55">${escapeHtml(hello)}<br><br>${escapeHtml(s.line)}</td></tr>
<tr><td style="padding:16px 28px 24px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#0b6e69;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:10px">${escapeHtml(s.cta)}</a></td></tr>
<tr><td style="padding:0 28px 28px;font-size:12px;line-height:1.5;color:#4e6463">${escapeHtml(footer)}</td></tr>
</table></td></tr></table></body></html>`;
  const sms = `MediCore: ${s.line} ${url}`.slice(0, 300);
  return { subject: `${s.subject} · MediCore`, text, html, sms };
}
