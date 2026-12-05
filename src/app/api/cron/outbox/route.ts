import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { processOutbox } from "@/services/notifications/outbox";

/**
 * Backup sweep for queued notifications (normally they're sent straight after each action).
 * Vercel Cron calls this with "Authorization: Bearer <CRON_SECRET>"; anything else is refused.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const authorised =
    Boolean(secret) && auth.length === expected.length && timingSafeEqual(Buffer.from(auth), Buffer.from(expected));
  if (!authorised) return new NextResponse("Unauthorized", { status: 401 });

  try {
    let total = { configured: [] as string[], claimed: 0, sent: 0, failed: 0 };
    for (let i = 0; i < 4; i++) {
      const run = await processOutbox(25);
      total = {
        configured: run.configured,
        claimed: total.claimed + run.claimed,
        sent: total.sent + run.sent,
        failed: total.failed + run.failed,
      };
      if (run.claimed < 25) break;
    }
    return NextResponse.json(total, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "delivery failed" }, { status: 500 });
  }
}
