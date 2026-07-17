import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/Card";
import { AuditLogFilters } from "./AuditLogFilters";

const PAGE_SIZE = 50;

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: { search?: string; from?: string; to?: string; page?: string };
}) {
  const session = await requireRole("view_audit_log");
  const workspaceId = session.user.workspaceId!;

  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const where: {
    workspaceId: string;
    action?: { contains: string; mode: "insensitive" };
    createdAt?: { gte?: Date; lte?: Date };
  } = { workspaceId };

  if (searchParams.search) {
    where.action = { contains: searchParams.search, mode: "insensitive" };
  }
  if (searchParams.from || searchParams.to) {
    where.createdAt = {};
    if (searchParams.from) where.createdAt.gte = new Date(searchParams.from);
    if (searchParams.to) where.createdAt.lte = new Date(searchParams.to);
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Audit log
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          Every action taken in this workspace — who did what, and when. Read-only.
        </p>
      </div>

      <AuditLogFilters />

      <Card>
        {logs.length === 0 ? (
          <div className="px-6 py-16 text-center text-[13px] text-mist-500">
            No matching activity.
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-mist-300/25 text-left text-[11.5px] font-semibold uppercase tracking-wide text-mist-500">
                <th className="px-6 py-3">When</th>
                <th className="px-0 py-3">Who</th>
                <th className="px-0 py-3">Action</th>
                <th className="px-6 py-3">Entity</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(
                (l: {
                  id: string;
                  createdAt: Date;
                  user: { name: string; email: string } | null;
                  action: string;
                  entityType: string;
                  entityId: string | null;
                }) => (
                  <tr key={l.id} className="border-b border-mist-300/20 last:border-0">
                    <td className="px-6 py-3 text-[12.5px] text-mist-600">
                      {l.createdAt.toLocaleString("en-GB")}
                    </td>
                    <td className="px-0 py-3 text-[13px] text-ink-900">
                      {l.user ? l.user.name : <span className="text-mist-500">System</span>}
                    </td>
                    <td className="px-0 py-3">
                      <code className="rounded bg-paper-100 px-2 py-1 font-mono text-[12px] text-ink-700">
                        {l.action}
                      </code>
                    </td>
                    <td className="px-6 py-3 text-[12.5px] text-mist-500">{l.entityType}</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[12.5px] text-mist-600">
          <span>
            Page {page} of {totalPages} · {total} total
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <a
                href={`?${new URLSearchParams({ ...searchParams, page: String(page - 1) }).toString()}`}
                className="rounded-lg border border-mist-300/60 px-3 py-1.5 hover:border-ink-800"
              >
                ← Previous
              </a>
            )}
            {page < totalPages && (
              <a
                href={`?${new URLSearchParams({ ...searchParams, page: String(page + 1) }).toString()}`}
                className="rounded-lg border border-mist-300/60 px-3 py-1.5 hover:border-ink-800"
              >
                Next →
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
