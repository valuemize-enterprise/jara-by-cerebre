import type { Role } from "@prisma/client";

/**
 * Permissions
 * ─────────────────────────────────────────────────────────────
 * One matrix, checked everywhere — API routes, server actions,
 * and UI conditionals all call `can()` against this same table.
 * Never duplicate a permission check inline; add the action here
 * instead, so there is exactly one place that defines "who can
 * approve a campaign."
 *
 * SUPER_ADMIN is deliberately narrow. It's Cerebre's own role for
 * licence issuance and platform health — NOT a backdoor into a
 * client's contacts, templates, or campaigns. That boundary is the
 * literal implementation of the promise made to RMB: "we don't see
 * your data." Don't widen this role to make a later feature
 * convenient — add a workspace-scoped ADMIN action instead.
 */

export type Action =
  | "manage_users"
  | "manage_brand"
  | "activate_licence" // paste a signed code to renew — workspace-side
  | "issue_licence" // generate a signed code — Cerebre-side only
  | "view_audit_log"
  | "export_compliance_report"
  | "view_templates" // browse the Template Bank — lighter than editing rights, every workspace role gets this
  | "create_template"
  | "edit_template"
  | "publish_template"
  | "delete_template"
  | "generate_ai_template"
  | "manage_contacts"
  | "import_contacts"
  | "create_campaign"
  | "send_campaign"
  | "approve_campaign"
  | "view_analytics";

const MATRIX: Record<Role, Action[]> = {
  SUPER_ADMIN: ["issue_licence"],

  ADMIN: [
    "manage_users",
    "manage_brand",
    "activate_licence",
    "view_audit_log",
    "export_compliance_report",
    "view_templates",
    "create_template",
    "edit_template",
    "publish_template",
    "delete_template",
    "generate_ai_template",
    "manage_contacts",
    "import_contacts",
    "create_campaign",
    "send_campaign",
    "approve_campaign",
    "view_analytics",
  ],

  EDITOR: [
    "view_templates",
    "create_template",
    "edit_template",
    "publish_template",
    "generate_ai_template",
    "manage_contacts",
    "import_contacts",
    "create_campaign",
    "view_analytics",
  ],

  SENDER: ["view_templates", "create_campaign", "generate_ai_template", "view_analytics"],

  VIEWER: ["view_templates", "view_audit_log", "view_analytics"],
};

export function can(role: Role | undefined | null, action: Action): boolean {
  if (!role) return false;
  return MATRIX[role]?.includes(action) ?? false;
}

/** Throws — use in server actions / route handlers to hard-stop unauthorised calls. */
export function assertCan(role: Role | undefined | null, action: Action): void {
  if (!can(role, action)) {
    throw new PermissionError(action, role ?? undefined);
  }
}

export class PermissionError extends Error {
  constructor(
    public action: Action,
    public role?: Role
  ) {
    super(`Role ${role ?? "(none)"} is not permitted to perform "${action}"`);
    this.name = "PermissionError";
  }
}
