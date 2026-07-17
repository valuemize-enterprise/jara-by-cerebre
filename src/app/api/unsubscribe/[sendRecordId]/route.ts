import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * One-click unsubscribe, per Gmail/Yahoo bulk-sender requirements.
 * Deliberately public — the recipient clicking this link has no
 * JARA session and never will, same reasoning as /api/media/[id].
 *
 * Handles both GET (a person clicking the link in their email
 * client) and POST (the List-Unsubscribe-Post header tells mailbox
 * providers they can trigger this automatically without the person
 * even opening the email — the "One-Click" mechanism the header in
 * send-campaign.ts advertises).
 */
async function handleUnsubscribe(sendRecordId: string): Promise<NextResponse> {
  let sendRecord;
  try {
    sendRecord = await prisma.sendRecord.findUnique({
      where: { id: sendRecordId },
      include: { contact: true, campaign: { select: { workspaceId: true } } },
    });
  } catch {
    return new NextResponse("Internal server error", { status: 500 });
  }

  if (!sendRecord) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    await prisma.$transaction([
      prisma.contact.update({
        where: { id: sendRecord.contactId },
        data: { status: "UNSUBSCRIBED" },
      }),
      prisma.suppressionEntry.upsert({
        where: {
          workspaceId_email: { workspaceId: sendRecord.campaign.workspaceId, email: sendRecord.contact.email },
        },
        update: { reason: "UNSUBSCRIBED" },
        create: {
          workspaceId: sendRecord.campaign.workspaceId,
          email: sendRecord.contact.email,
          reason: "UNSUBSCRIBED",
        },
      }),
      prisma.emailEvent.create({
        data: {
          campaignId: sendRecord.campaignId,
          contactId: sendRecord.contactId,
          type: "UNSUBSCRIBED",
          occurredAt: new Date(),
        },
      }),
    ]);
  } catch {
    return new NextResponse("Internal server error", { status: 500 });
  }

  return new NextResponse(
    `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Unsubscribed</title></head><body style="font-family: -apple-system, sans-serif; padding: 60px 20px; text-align: center; color: #333;"><h1 style="font-size: 20px;">You've been unsubscribed</h1><p style="color: #666;">You won't receive further emails like this one.</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}

export async function GET(_req: NextRequest, { params }: { params: { sendRecordId: string } }) {
  return handleUnsubscribe(params.sendRecordId);
}

export async function POST(_req: NextRequest, { params }: { params: { sendRecordId: string } }) {
  return handleUnsubscribe(params.sendRecordId);
}
