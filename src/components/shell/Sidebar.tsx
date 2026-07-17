"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconGrid,
  IconLayers,
  IconSparkles,
  IconWand,
  IconUsers,
  IconSend,
  IconCheckCircle,
  IconBarChart,
  IconShield,
  IconInbox,
  IconSettings,
} from "@/components/ui/icons";

// Real routes get real hrefs; modules whose phase hasn't landed yet
// keep href="#" deliberately, rather than a live link into nothing —
// swap these to real paths as each phase ships.
const NAV = (
  showContacts: boolean,
  showTemplates: boolean,
  showAIStudio: boolean,
  showSendCentre: boolean,
  showAnalytics: boolean,
  showApprovals: boolean,
  showAuditLog: boolean
) => [
  { label: "Dashboard", icon: IconGrid, href: "/dashboard" },
  ...(showTemplates ? [{ label: "Template Bank", icon: IconLayers, href: "/templates" }] : []),
  ...(showAIStudio ? [{ label: "AI Studio", icon: IconSparkles, href: "/ai-studio", badge: "AI" }] : []),
  { label: "Design Studio", icon: IconWand, href: "#" },
  ...(showContacts ? [{ label: "Contacts", icon: IconUsers, href: "/contacts" }] : []),
  ...(showSendCentre ? [{ label: "Send Centre", icon: IconSend, href: "/send" }] : []),
  ...(showApprovals ? [{ label: "Approvals", icon: IconCheckCircle, href: "/approvals" }] : []),
  ...(showAnalytics ? [{ label: "Analytics", icon: IconBarChart, href: "/analytics" }] : []),
  ...(showAnalytics ? [{ label: "Deliverability", icon: IconInbox, href: "/deliverability" }] : []),
  ...(showAuditLog ? [{ label: "Audit Log", icon: IconShield, href: "/audit-log" }] : []),
];

export function Sidebar({
  showSettings,
  showContacts,
  showTemplates,
  showAIStudio,
  showSendCentre,
  showAnalytics,
  showApprovals,
  showAuditLog,
  workspaceLogoUrl,
}: {
  showSettings: boolean;
  showContacts: boolean;
  showTemplates: boolean;
  showAIStudio: boolean;
  showSendCentre: boolean;
  showAnalytics: boolean;
  showApprovals: boolean;
  showAuditLog: boolean;
  workspaceLogoUrl?: string | null;
}) {
  const pathname = usePathname();
  const navItems = NAV(showContacts, showTemplates, showAIStudio, showSendCentre, showAnalytics, showApprovals, showAuditLog);

  return (
    <aside className="flex h-screen w-64 flex-shrink-0 flex-col border-r border-white/10 bg-ink-900">
      <div className="flex h-16 items-center gap-2.5 px-6">
        {workspaceLogoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={workspaceLogoUrl} alt="" className="h-7 w-7 rounded object-contain" />
        ) : (
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brass">
            <span className="font-display text-[12px] font-bold text-ink-900">J</span>
          </div>
        )}
        <span className="font-display text-[14px] font-semibold text-white">
          JARA{workspaceLogoUrl && <span className="font-normal text-white/40"> · your workspace</span>}
        </span>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map(({ label, icon: Icon, href, badge }) => {
          const active = href !== "#" && pathname.startsWith(href);
          return (
            <Link
              key={label}
              href={href}
              className={`group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.08] text-white"
                  : "text-white/55 hover:bg-white/[0.05] hover:text-white/90"
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`h-[17px] w-[17px] ${active ? "text-brass" : "text-white/40 group-hover:text-white/70"}`}
                />
                {label}
              </span>
              {badge && (
                <span className="rounded-full bg-brass/15 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-brass">
                  {badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {showSettings && (
        <div className="border-t border-white/10 p-3">
          <Link
            href="/settings/users"
            className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-colors ${
              pathname.startsWith("/settings")
                ? "bg-white/[0.08] text-white"
                : "text-white/55 hover:bg-white/[0.05] hover:text-white/90"
            }`}
          >
            <IconSettings
              className={`h-[17px] w-[17px] ${pathname.startsWith("/settings") ? "text-brass" : "text-white/40"}`}
            />
            Settings
          </Link>
        </div>
      )}
    </aside>
  );
}
