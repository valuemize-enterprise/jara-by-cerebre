import { prisma } from "@/lib/prisma";
import {
  extractRequiredTags,
  buildContactTagValues,
  resolveMergeTagsInHtml,
} from "@/lib/send/resolve-merge-tags";
import { lintSubjectLine, lintBodyContent, type LintIssue } from "@/lib/send/content-lint";
import { checkComplianceIssues, type ComplianceIssue } from "@/lib/send/compliance-lint";

export type CampaignPreviewResult = {
  html: string;
  subjectIssues: LintIssue[];
  bodyIssues: LintIssue[];
  complianceIssues: ComplianceIssue[];
};

/**
 * Builds the same merged-with-a-real-contact preview the Send
 * Centre's Review step shows, plus every content check that would
 * run at actual send time. Shared so the wizard and the Approvals
 * panel (an Admin reviewing someone else's campaign) show the exact
 * same thing — an approver should see precisely what they're
 * approving, not a simplified summary.
 */
export async function buildCampaignPreview(campaignId: string, workspaceId: string): Promise<CampaignPreviewResult> {
  const campaign = await prisma.campaign.findUniqueOrThrow({
    where: { id: campaignId },
    include: { template: true },
  });

  const sampleContact = campaign.groupId
    ? await prisma.contact.findFirst({
        where: { groups: { some: { groupId: campaign.groupId } }, status: "ACTIVE" },
        include: { customFieldValues: { include: { definition: { select: { key: true } } } } },
      })
    : await prisma.contact.findFirst({
        where: { workspaceId, status: "ACTIVE" },
        include: { customFieldValues: { include: { definition: { select: { key: true } } } } },
      });

  const requiredTags = extractRequiredTags(campaign.template.compiledHtml);
  const values = sampleContact
    ? buildContactTagValues(
        sampleContact,
        sampleContact.customFieldValues.map((v: { value: string; definition: { key: string } }) => ({
          key: v.definition.key,
          value: v.value,
        }))
      )
    : { first_name: "Sample", last_name: "Contact", email: "sample@example.com" };
  values.unsubscribe_url = "#preview-only";
  for (const tag of requiredTags) {
    if (!values[tag]) values[tag] = `[${tag}]`;
  }

  const html = resolveMergeTagsInHtml(campaign.template.compiledHtml, values);

  // Licence-tier gate for the compliance checker — Professional and
  // above only, matching the v3 blueprint's package table.
  const licence = await prisma.licence.findUnique({
    where: { workspaceId },
    include: { tier: true },
  });
  const features = (licence?.tier.features ?? {}) as { complianceAssistant?: boolean };
  const complianceIssues = features.complianceAssistant
    ? checkComplianceIssues(`${campaign.subject} ${html}`)
    : [];

  return {
    html,
    subjectIssues: lintSubjectLine(campaign.subject),
    bodyIssues: lintBodyContent(campaign.template.compiledHtml),
    complianceIssues,
  };
}
