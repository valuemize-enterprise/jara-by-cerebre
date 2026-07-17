import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyResendWebhookSignature } from "@/lib/send/webhook-verify";
import { suppressContactAutomatically } from "@/lib/send/auto-suppress";
import type { EmailEventType } from "@prisma/client";

/**
 * Public by necessity (Resend calls this, not a logged-in user) but
 * signature-verified on every request — see webhook-verify.ts for
 * why an unverified endpoint here would be a real attack surface
 * (fake bounces could suppress real contacts; fake deliveries could
 * hide genuine failures).
 *
 * Must read the RAW body before anything touches it — Svix's
 * signature is computed over the exact bytes sent, and Next.js's
 * automatic JSON body parsing would break that if used here.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const verification = verifyResendWebhookSignature(
    rawBody,
    {
      svixId: req.headers.get("svix-id") ?? "",
      svixTimestamp: req.headers.get("svix-timestamp") ?? "",
      svixSignature: req.headers.get("svix-signature") ?? "",
    },
    secret
  );

  if (!verification.valid) {
    return NextResponse.json({ error: verification.reason }, { status: 401 });
  }

  let event: { type?: string; created_at?: string; data?: Record<string, unknown> };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const emailId = typeof event.data?.email_id === "string" ? event.data.email_id : undefined;
  if (!emailId) {
    return NextResponse.json({ ok: true });
  }

  let sendRecord;
  try {
    sendRecord = await prisma.sendRecord.findFirst({
      where: { resendMessageId: emailId },
      include: { contact: true },
    });
  } catch {
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }

  if (!sendRecord) {
    return NextResponse.json({ ok: true });
  }

  const occurredAt = event.created_at ? new Date(event.created_at) : new Date();

  const writeEvent = (type: EmailEventType, metadata?: Record<string, unknown>) =>
    prisma.emailEvent.create({
      data: {
        campaignId: sendRecord.campaignId,
        contactId: sendRecord.contactId,
        type,
        metadata: metadata as any,
        occurredAt,
      },
    });

  try {
    switch (event.type) {
      case "email.delivered":
        await prisma.$transaction([
          prisma.sendRecord.update({ where: { id: sendRecord.id }, data: { status: "DELIVERED" } }),
          writeEvent("DELIVERED"),
        ]);
        break;

      case "email.opened":
        await writeEvent("OPENED");
        break;

      case "email.clicked": {
        const click = event.data?.click as { link?: string } | undefined;
        await writeEvent("CLICKED", click?.link ? { link: click.link } : undefined);
        break;
      }

      case "email.bounced": {
        const bounce = event.data?.bounce as { type?: string; message?: string } | undefined;
        const isHardBounce = (bounce?.type ?? "Permanent") === "Permanent";

        await prisma.$transaction([
          prisma.sendRecord.update({ where: { id: sendRecord.id }, data: { status: "BOUNCED" } }),
          writeEvent("BOUNCED", bounce ? { bounceType: bounce.type, message: bounce.message } : undefined),
        ]);

        if (isHardBounce) {
          await suppressContactAutomatically(sendRecord.contactId, "HARD_BOUNCE");
        }
        break;
      }

      case "email.complained":
        await writeEvent("COMPLAINED");
        await suppressContactAutomatically(sendRecord.contactId, "SPAM_COMPLAINT");
        break;

      default:
        console.warn(`[webhook] Unhandled event type: ${event.type}`);
        break;
    }
  } catch (err) {
    console.error("[webhook] Error processing event:", err);
    return NextResponse.json({ error: "Event processing failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
