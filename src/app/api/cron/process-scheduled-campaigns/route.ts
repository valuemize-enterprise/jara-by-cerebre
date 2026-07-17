import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendCampaignNow } from "@/lib/send/send-campaign";
import crypto from "crypto";

function verifyCronSecret(authHeader: string | null, expected: string): boolean {
  if (!authHeader) return false;
  const received = authHeader.replace(/^Bearer /, "");
  if (received.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

/**
 * Not a real cron job — Next.js Route Handlers don't run on a
 * schedule by themselves. This is what a real cron trigger (Vercel
 * Cron, a scheduled GitHub Action, anything that can hit a URL on a
 * timer) calls. Protected by a shared secret rather than a user
 * session, since nobody is logged in when a schedule fires.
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

  let dueCampaigns;
  try {
    dueCampaigns = await prisma.campaign.findMany({
      where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } },
    });
  } catch (err) {
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  const results = [];
  for (const campaign of dueCampaigns) {
    try {
      const summary = await sendCampaignNow(campaign.id);
      results.push({ campaignId: campaign.id, ...summary });
    } catch (err) {
      results.push({
        campaignId: campaign.id,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }

  return NextResponse.json({ processed: dueCampaigns.length, results });
}
