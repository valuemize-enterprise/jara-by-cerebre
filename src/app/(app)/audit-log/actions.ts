"use server";

import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function exportAuditLogCsvAction(filters: {
  search: string;
  from: string;
  to: string;
}): Promise<string> {
  const session = await requireRole("view_audit_log");
  const workspaceId = session.user.workspaceId!;

  const where: {
    workspaceId: string;
    action?: { contains: string; mode: "insensitive" };
    createdAt?: { gte?: Date; lte?: Date };
  } = { workspaceId };

  if (filters.search.trim()) {
    where.action = { contains: filters.search.trim(), mode: "insensitive" };
  }
  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) where.createdAt.gte = new Date(filters.from);
    if (filters.to) where.createdAt.lte = new Date(filters.to);
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, email: true } } },
    take: 5000, // a hard sanity cap — see DECISIONS.md
  });

  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = "Timestamp,User,Action,Entity Type,Entity ID\n";
  const rows = logs
    .map((l: {
      createdAt: Date;
      user: { name: string; email: string } | null;
      action: string;
      entityType: string;
      entityId: string | null;
    }) =>
      [
        escape(l.createdAt.toISOString()),
        escape(l.user ? `${l.user.name} <${l.user.email}>` : "System"),
        escape(l.action),
        escape(l.entityType),
        escape(l.entityId ?? ""),
      ].join(",")
    )
    .join("\n");

  return header + rows;
}
