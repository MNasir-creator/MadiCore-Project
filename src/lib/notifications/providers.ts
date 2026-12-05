import "server-only";
import nodemailer from "nodemailer";
import type { Database } from "@/types/database";

export type Channel = Database["public"]["Enums"]["notification_channel"];

export interface Provider {
  channel: Exclude<Channel, "in_app">;
  name: string;
  send(to: string, message: { subject: string; text: string; html: string; sms: string }): Promise<void>;
}

/** SMTP email (for example Gmail with an app password). Configured only when all variables are set. */
function emailProvider(): Provider | null {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.EMAIL_FROM || `MediCore <${user}>`;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return {
    channel: "email",
    name: host,
    async send(to, m) {
      await transport.sendMail({ from, to, subject: m.subject, text: m.text, html: m.html });
    },
  };
}

/** Twilio SMS. Configured only when all variables are set (paid service). */
function smsProvider(): Provider | null {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) return null;
  return {
    channel: "sms",
    name: "twilio",
    async send(to, m) {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ To: to, From: from, Body: m.sms }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) throw new Error(`SMS provider returned ${res.status}`);
    },
  };
}

export function configuredProviders(): Provider[] {
  return [emailProvider(), smsProvider()].filter((p): p is Provider => p !== null);
}

/** Pakistani mobile numbers (03xx…) in international form; null when it isn't one. */
export function toE164(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "");
  if (/^\+923\d{9}$/.test(digits)) return digits;
  if (/^03\d{9}$/.test(digits)) return `+92${digits.slice(1)}`;
  if (/^923\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}
