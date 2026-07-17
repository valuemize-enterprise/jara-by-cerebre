import { NextRequest, NextResponse } from "next/server";
import { applyRetentionPolicy } from "@/lib/compliance/retention";
import crypto from "crypto";

function verifyCronSecret(authHeader: string | null, expected: string): boolean {
  if (!authHeader) return false;
  const received = authHeader.replace(/^Bearer /, "");
  if (received.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

/**
 * Same pattern as /api/cron/process-scheduled-campaigns — this isn't
 * a real cron job by itself, Next.js doesn't run anything on a
 * schedule. Needs an external trigger (Vercel Cron, a scheduled
 * task, anything that can hit a URL periodically — a monthly
 * schedule is plenty for a retention job).
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;

  if (!expected) {
    return NextResponse.json({ error: "CRON_SECRET is not configured." }, { status: 500 });
  }
  if (!verifyCronSecret(authHeader, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await applyRetentionPolicy();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: "Failed to apply retention policy" }, { status: 500 });
  }
}
