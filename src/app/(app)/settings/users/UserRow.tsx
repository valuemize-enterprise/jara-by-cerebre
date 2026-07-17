"use client";

import { useTransition } from "react";
import type { Role, UserStatus } from "@prisma/client";
import { updateUserRoleAction, toggleUserStatusAction } from "./actions";
import { Badge } from "@/components/ui/Badge";

const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  EDITOR: "Editor",
  SENDER: "Sender",
  VIEWER: "Viewer",
};

export function UserRow({
  id,
  name,
  email,
  role,
  status,
  isSelf,
}: {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  isSelf: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <tr className="border-b border-mist-300/20 last:border-0">
      <td className="py-4 pl-6 pr-4">
        <div className="font-medium text-ink-900">
          {name} {isSelf && <span className="text-mist-500">(you)</span>}
        </div>
        <div className="text-[12.5px] text-mist-500">{email}</div>
      </td>
      <td className="py-4 pr-4">
        <select
          defaultValue={role}
          disabled={isSelf || isPending}
          onChange={(e) =>
            startTransition(() => updateUserRoleAction(id, e.target.value as Role))
          }
          className="rounded-lg border border-mist-300/50 bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-ink-900 disabled:opacity-50"
        >
          {(["ADMIN", "EDITOR", "SENDER", "VIEWER"] as Role[]).map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </td>
      <td className="py-4 pr-4">
        <Badge tone={status === "ACTIVE" ? "signal" : "mist"}>
          {status === "ACTIVE" ? "Active" : status === "SUSPENDED" ? "Suspended" : "Invited"}
        </Badge>
      </td>
      <td className="py-4 pr-6 text-right">
        <button
          disabled={isSelf || isPending}
          onClick={() => startTransition(() => toggleUserStatusAction(id))}
          className="text-[12.5px] font-medium text-mist-700 hover:text-danger disabled:opacity-40 disabled:hover:text-mist-700"
        >
          {status === "ACTIVE" ? "Suspend" : "Reactivate"}
        </button>
      </td>
    </tr>
  );
}
