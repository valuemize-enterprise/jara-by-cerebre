import { prisma } from "@/lib/prisma";
import { getResendClient, getSendFromAddress, SendingNotConfiguredError } from "./resend-client";
import {
  extractRequiredTags,
  buildContactTagValues,
  checkUnresolvedTags,
  resolveMergeTagsInHtml,
  type TagValueMap,
} from "./resolve-merge-tags";
import { generatePlainTextAlternative } from "./generate-plaintext";
import { lintSubjectLine, lintBodyContent, hasBlockers, type LintIssue } from "./content-lint";
import { checkComplianceIssues } from "./compliance-lint";
import { getWarmupStatus } from "./warmup";
import { buildUnsubscribeUrl } from "./unsubscribe";

export type SendCampaignSummary = {
  sent: number;
  skipped: number;
  failed: number;
  skipReasons: string[];
  blockers: string[];
};

async function getCustomFieldValuesForContact(
  contactId: string
): Promise<{ key: string; value: string }[]> {
  const values = await prisma.customFieldValue.findMany({
    where: { contactId },
    include: { definition: { select: { key: true } } },
  });
  return values.map((v: { value: string; definition: { key: string } }) => ({
    key: v.definition.key,
    value: v.value,
  }));
}

/**
 * The full send. Runs a campaign-level content lint first — a
 * blocker there (missing subject, no unsubscribe link) stops the
 * whole campaign before touching a single recipient. Per-recipient
 * problems (an unresolved merge tag, a suppressed contact) only
 * skip that one recipient; they don't stop the campaign.
 */
export async function sendCampaignNow(campaignId: string): Promise<SendCampaignSummary> {
  const campaign = await prisma.campaign.findUniqueOrThrow({
    where: { id: campaignId },
    include: { template: true, group: true },
  });

  const subjectIssues = lintSubjectLine(campaign.subject);
  const bodyIssues = lintBodyContent(campaign.template.compiledHtml);
  const allIssues: LintIssue[] = [...subjectIssues, ...bodyIssues];

  if (hasBlockers(allIssues)) {
    return {
      sent: 0,
      skipped: 0,
      failed: 0,
      skipReasons: [],
      blockers: allIssues.filter((i) => i.severity === "blocker").map((i) => i.message),
    };
  }

  // Compliance check, gated by licence tier (Professional+) — see
  // preview.ts for the same gate used in the wizard's Review step.
  // Checked here too, not only in the UI, because the UI check is
  // advisory: this is the actual send path and the real backstop.
  const licence = await prisma.licence.findUnique({
    where: { workspaceId: campaign.workspaceId },
    include: { tier: true },
  });
  const features = (licence?.tier.features ?? {}) as { complianceAssistant?: boolean };
  if (features.complianceAssistant) {
    const complianceIssues = checkComplianceIssues(`${campaign.subject} ${campaign.template.compiledHtml}`);
    if (complianceIssues.length > 0) {
      return {
        sent: 0,
        skipped: 0,
        failed: 0,
        skipReasons: [],
        blockers: complianceIssues.map((c) => c.message),
      };
    }
  }

  const warmup = await getWarmupStatus(campaign.workspaceId);
  if (warmup.remainingToday <= 0) {
    return {
      sent: 0,
      skipped: 0,
      failed: 0,
      skipReasons: [],
      blockers: [
        `Today's sending limit (${warmup.dailyCap}, part of warming up your sending domain) has been reached. The rest will need to go out tomorrow.`,
      ],
    };
  }

  const contacts = campaign.groupId
    ? await prisma.contact.findMany({
        where: { groups: { some: { groupId: campaign.groupId } }, status: "ACTIVE" },
        take: warmup.remainingToday,
      })
    : await prisma.contact.findMany({
        where: { workspaceId: campaign.workspaceId, status: "ACTIVE" },
        take: warmup.remainingToday,
      });

  const requiredTags = extractRequiredTags(campaign.template.compiledHtml);
  const recipientsThisRun = contacts.slice(0, warmup.remainingToday);

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const skipReasons: string[] = [];

  let resendClient;
  try {
    resendClient = getResendClient();
  } catch (err) {
    if (err instanceof SendingNotConfiguredError) {
      return { sent: 0, skipped: 0, failed: 0, skipReasons: [], blockers: [err.message] };
    }
    throw err;
  }

  for (const contact of recipientsThisRun) {
    const customFieldValues = await getCustomFieldValuesForContact(contact.id);
    const tagValues: TagValueMap = buildContactTagValues(contact, customFieldValues);
    // Placeholder so the unresolved-tag check below doesn't flag our
    // own system-provided tag — the real value is computed after we
    // have a SendRecord id to build the URL from.
    tagValues.unsubscribe_url = "pending";

    const unresolved = checkUnresolvedTags(requiredTags, tagValues);
    if (unresolved.length > 0) {
      skipped++;
      skipReasons.push(`${contact.email}: missing ${unresolved.join(", ")}`);
      continue;
    }

    const sendRecord = await prisma.sendRecord.create({
      data: {
        campaignId: campaign.id,
        contactId: contact.id,
        renderedHtmlSnapshot: "", // filled in immediately below
        status: "QUEUED",
      },
    });

    tagValues.unsubscribe_url = buildUnsubscribeUrl(sendRecord.id);
    const resolvedHtml = resolveMergeTagsInHtml(campaign.template.compiledHtml, tagValues);
    const plainText = generatePlainTextAlternative(resolvedHtml);
    const unsubscribeUrl = tagValues.unsubscribe_url;

    await prisma.sendRecord.update({
      where: { id: sendRecord.id },
      data: { renderedHtmlSnapshot: resolvedHtml },
    });

    try {
      const result = await resendClient.emails.send({
        from: getSendFromAddress(),
        to: contact.email,
        subject: campaign.subject,
        html: resolvedHtml,
        text: plainText,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });

      if (result.error) {
        failed++;
        await prisma.sendRecord.update({
          where: { id: sendRecord.id },
          data: { status: "FAILED" },
        });
      } else {
        sent++;
        await prisma.sendRecord.update({
          where: { id: sendRecord.id },
          data: { status: "SENT", resendMessageId: result.data?.id },
        });
      }
    } catch {
      failed++;
      await prisma.sendRecord.update({
        where: { id: sendRecord.id },
        data: { status: "FAILED" },
      });
    }
  }

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      status: sent > 0 ? "SENT" : failed > 0 ? "FAILED" : "DRAFT",
      sentAt: sent > 0 ? new Date() : undefined,
    },
  });

  await prisma.auditLog.create({
    data: {
      workspaceId: campaign.workspaceId,
      action: "campaign.sent",
      entityType: "Campaign",
      entityId: campaign.id,
      metadata: { sent, skipped, failed, totalContacts: contacts.length },
    },
  });

  return {
    sent,
    skipped,
    failed,
    skipReasons,
    blockers: allIssues.filter((i) => i.severity === "warning").map((i) => i.message),
  };
}

export type SendTestResult = { ok: boolean; error?: string };

/**
 * Sends one email to the requester's own address, merged with a
 * real recipient's data where one exists (so the test is honest
 * about what an actual contact will see) or clearly-labelled sample
 * data otherwise. This does not create a SendRecord — it's a
 * preview mechanism, not a real send, and doesn't count against the
 * warm-up cap or appear in campaign delivery stats.
 */
export async function sendTestEmail(
  campaignId: string,
  testerEmail: string,
  testerName: string
): Promise<SendTestResult> {
  const campaign = await prisma.campaign.findUniqueOrThrow({
    where: { id: campaignId },
    include: { template: true },
  });

  let sampleValues: TagValueMap;
  if (campaign.groupId) {
    const sampleContact = await prisma.contact.findFirst({
      where: { groups: { some: { groupId: campaign.groupId } }, status: "ACTIVE" },
    });
    if (sampleContact) {
      const customFieldValues = await getCustomFieldValuesForContact(sampleContact.id);
      sampleValues = buildContactTagValues(sampleContact, customFieldValues);
    } else {
      sampleValues = { first_name: testerName, last_name: "", email: testerEmail };
    }
  } else {
    sampleValues = { first_name: testerName, last_name: "", email: testerEmail };
  }
  sampleValues.unsubscribe_url = "#preview-only";

  // Fill anything still missing with a visible placeholder rather
  // than sending a test that silently looks more complete than a
  // real send would be — the point of a test is to catch problems.
  const requiredTags = extractRequiredTags(campaign.template.compiledHtml);
  for (const tag of requiredTags) {
    if (!sampleValues[tag]) sampleValues[tag] = `[${tag} — no sample value]`;
  }

  const resolvedHtml = resolveMergeTagsInHtml(campaign.template.compiledHtml, sampleValues);
  const plainText = generatePlainTextAlternative(resolvedHtml);

  try {
    const resendClient = getResendClient();
    const result = await resendClient.emails.send({
      from: getSendFromAddress(),
      to: testerEmail,
      subject: `[TEST] ${campaign.subject}`,
      html: resolvedHtml,
      text: plainText,
    });
    if (result.error) return { ok: false, error: result.error.message };
    return { ok: true };
  } catch (err) {
    if (err instanceof SendingNotConfiguredError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Something went wrong sending the test email." };
  }
}
