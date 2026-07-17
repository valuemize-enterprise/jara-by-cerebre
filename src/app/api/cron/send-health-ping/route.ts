import { NextRequest, NextResponse } from "next/server";
import { sendHealthPing } from "@/lib/licensing/health-ping";
import crypto from "crypto";

function verifyCronSecret(authHeader: string | null, expected: string): boolean {
  if (!authHeader) return false;
  const received = authHeader.replace(/^Bearer /, "");
  if (received.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

/**
 * Same pattern as the other /api/cron/* routes — needs an external
 * trigger (Vercel Cron, etc.) to actually fire on a schedule; daily
 * is plenty. A no-op response is expected and correct for a normal
 * Cerebre-hosted deployment with no CEREBRE_TELEMETRY_URL set.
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
    const result = await sendHealthPing();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: "Health ping failed" }, { status: 500 });
  }
}
