import Link from "next/link";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { GroupsManager } from "./GroupsManager";

export default async function GroupsPage() {
  const session = await requireRole("manage_contacts");

  const groups = await prisma.contactGroup.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { members: true } } },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link href="/contacts" className="text-[12.5px] font-medium text-mist-500 hover:text-ink-900">
          ← Back to contacts
        </Link>
        <h1 className="mt-3 font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Groups
        </h1>
        <p className="mt-1 max-w-xl text-[13.5px] text-mist-700">
          Segment your contacts so one campaign can go to Institutional
          Investors and a different one to Retail Fund Clients — without
          ever mixing the two lists.
        </p>
      </div>

      <GroupsManager
        groups={groups.map(
          (g: { id: string; name: string; description: string | null; _count: { members: number } }) => ({
            id: g.id,
            name: g.name,
            description: g.description,
            memberCount: g._count.members,
          })
        )}
      />
    </div>
  );
}
