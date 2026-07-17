import type { Role, UserStatus } from "@prisma/client";
import Link from "next/link";
import { requireRole } from "@/lib/session";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { CreateUserForm } from "./CreateUserForm";
import { UserRow } from "./UserRow";

export default async function UsersSettingsPage() {
  const session = await requireRole("manage_users");

  const users = await prisma.user.findMany({
    where: { workspaceId: session.user.workspaceId! },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
            Users &amp; roles
          </h1>
          <p className="mt-1 text-[13.5px] text-mist-700">
            Everyone with access to this workspace, and what they&rsquo;re
            allowed to do.
          </p>
        </div>
        {can(session.user.role, "activate_licence") && (
          <Link href="/settings/licence" className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
            Licence →
          </Link>
        )}
      </div>

      <CreateUserForm />

      <Card>
        <table className="w-full">
          <thead>
            <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
              <th className="px-6 py-4 font-semibold">Name</th>
              <th className="px-0 py-4 font-semibold">Role</th>
              <th className="px-0 py-4 font-semibold">Status</th>
              <th className="px-6 py-4 text-right font-semibold">&nbsp;</th>
            </tr>
          </thead>
          <tbody className="px-6">
            {users.map(
              (u: {
                id: string;
                name: string;
                email: string;
                role: Role;
                status: UserStatus;
              }) => (
                <UserRow
                  key={u.id}
                  id={u.id}
                  name={u.name}
                  email={u.email}
                  role={u.role}
                  status={u.status}
                  isSelf={u.id === session.user.id}
                />
              )
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
