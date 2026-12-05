import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => fn() }));

const rpc = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
const send = vi.fn();
vi.mock("@/lib/notifications/providers", async (orig) => {
  const real = await orig<typeof import("@/lib/notifications/providers")>();
  return { ...real, configuredProviders: () => [{ channel: "email", name: "test", send }] };
});

import { escapeHtml, renderTemplate, safeLink } from "@/lib/notifications/templates";
import { toE164 } from "@/lib/notifications/providers";
import { processOutbox } from "@/services/notifications/outbox";

const ctx = {
  recipientName: "Esha Khan",
  appointmentStartsAt: "2026-12-08T04:00:00Z",
  doctorName: "Dr. Kamran Malik",
  link: null,
  siteUrl: "https://madicore.example",
};

describe("renderTemplate", () => {
  it("writes appointment emails in Pakistan time with a portal link", () => {
    const m = renderTemplate("appointment_confirmed", ctx);
    expect(m.subject).toBe("Appointment confirmed · MediCore");
    expect(m.text).toContain("Hello Esha,");
    expect(m.text).toContain("with Dr. Kamran Malik on Tue 8 Dec, 9:00 am (Pakistan time)");
    expect(m.text).toContain("https://madicore.example/patient/appointments");
    expect(m.html).toContain('href="https://madicore.example/patient/appointments"');
  });
  it("never includes message text or clinical detail for chats and prescriptions", () => {
    const chat = renderTemplate("chat_message", { ...ctx, link: "/doctor/messages?c=abc" });
    expect(chat.text).toContain("You have a new message");
    expect(chat.text).toContain("https://madicore.example/doctor/messages?c=abc");
    const rx = renderTemplate("prescription_ready", ctx);
    expect(rx.text).toContain("has issued a prescription");
  });
  it("escapes names in HTML and only links inside the site", () => {
    const m = renderTemplate("appointment_confirmed", {
      ...ctx,
      recipientName: "<script>x</script>",
      link: "//evil.example",
    });
    expect(m.html).not.toContain("<script>");
    expect(m.text).not.toContain("evil.example");
    expect(safeLink("https://evil.example", "/x")).toBe("/x");
    expect(safeLink("/ok\r\nSet-Cookie: x", "/x")).toBe("/x");
    expect(escapeHtml(`"&'<>`)).toBe("&quot;&amp;&#39;&lt;&gt;");
  });
  it("falls back to a generic message for unknown templates and keeps SMS short", () => {
    const m = renderTemplate("something_new", ctx);
    expect(m.subject).toBe("Update from MediCore · MediCore");
    expect(m.sms.length).toBeLessThanOrEqual(300);
  });
});

describe("toE164", () => {
  it("accepts Pakistani mobile numbers in the usual forms", () => {
    expect(toE164("0300 1234567")).toBe("+923001234567");
    expect(toE164("+92 300 1234567")).toBe("+923001234567");
    expect(toE164("923001234567")).toBe("+923001234567");
  });
  it("rejects anything else", () => {
    expect(toE164("051 1234567")).toBeNull();
    expect(toE164("12345")).toBeNull();
    expect(toE164(null)).toBeNull();
  });
});

describe("processOutbox", () => {
  beforeEach(() => {
    process.env.SUPABASE_SECRET_KEY = "test";
    rpc.mockReset();
    send.mockReset();
  });
  afterEach(() => {
    delete process.env.SUPABASE_SECRET_KEY;
  });

  const row = (over: Record<string, unknown> = {}) => ({
    id: "r1",
    channel: "email",
    template_key: "appointment_confirmed",
    payload: {},
    attempts: 1,
    recipient_email: "esha@example.com",
    recipient_phone: null,
    recipient_name: "Esha",
    appointment_starts_at: null,
    doctor_name: null,
    ...over,
  });

  it("sends claimed rows and records success", async () => {
    rpc.mockImplementation(async (fn: string) =>
      fn === "outbox_claim" ? { data: [row()], error: null } : { error: null },
    );
    const run = await processOutbox(5);
    expect(run).toMatchObject({ configured: ["email"], claimed: 1, sent: 1, failed: 0 });
    expect(send).toHaveBeenCalledWith(
      "esha@example.com",
      expect.objectContaining({ subject: "Appointment confirmed · MediCore" }),
    );
    expect(rpc).toHaveBeenCalledWith("outbox_complete", { p_id: "r1", p_ok: true, p_error: undefined });
  });

  it("records failures without leaking addresses", async () => {
    rpc.mockImplementation(async (fn: string) =>
      fn === "outbox_claim" ? { data: [row()], error: null } : { error: null },
    );
    send.mockRejectedValue(new Error("550 mailbox esha@example.com unavailable"));
    const run = await processOutbox(5);
    expect(run.failed).toBe(1);
    const call = rpc.mock.calls.find((c) => c[0] === "outbox_complete")!;
    expect(call[1].p_ok).toBe(false);
    expect(call[1].p_error).toContain("[address]");
    expect(call[1].p_error).not.toContain("esha@example.com");
  });

  it("fails a row with no address instead of sending", async () => {
    rpc.mockImplementation(async (fn: string) =>
      fn === "outbox_claim" ? { data: [row({ recipient_email: null })], error: null } : { error: null },
    );
    const run = await processOutbox(5);
    expect(send).not.toHaveBeenCalled();
    expect(run.failed).toBe(1);
  });

  it("does nothing without the secret key", async () => {
    delete process.env.SUPABASE_SECRET_KEY;
    const run = await processOutbox(5);
    expect(run.claimed).toBe(0);
    expect(rpc).not.toHaveBeenCalled();
  });
});
