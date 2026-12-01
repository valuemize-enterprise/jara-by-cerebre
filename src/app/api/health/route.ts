import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Check the database on every request; without this Next.js runs the
// check once at build time and serves that stale answer forever.
export const dynamic = "force-dynamic";

/**
 * Deliberately minimal and public — this is what an uptime monitor
 * hits, not where licence or workspace data lives. Confirms the app
 * is running and can actually reach its database, nothing more.
 * Per-workspace licence status is a different concern, handled by
 * the outbound health ping (src/lib/licensing/health-ping.ts) that a
 * genuinely self-hosted deployment can push to Cerebre — that's a
 * deliberate outbound call this app makes, not something an
 * unauthenticated caller can pull from here.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", timestamp: new Date().toISOString(), database: "connected" });
  } catch {
    return NextResponse.json(
      { status: "degraded", timestamp: new Date().toISOString(), database: "unreachable" },
      { status: 503 }
    );
  }
}
