"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { exportAuditLogCsvAction } from "./actions";
import { Button } from "@/components/ui/Button";
import { IconUpload } from "@/components/ui/icons";

export function AuditLogFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [from, setFrom] = useState(searchParams.get("from") ?? "");
  const [to, setTo] = useState(searchParams.get("to") ?? "");
  const [isExporting, setIsExporting] = useState(false);

  function applyFilters() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    router.push(`/audit-log?${params.toString()}`);
  }

  async function handleExport() {
    setIsExporting(true);
    try {
      const csv = await exportAuditLogCsvAction({ search, from, to });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "audit_log_export.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <label className="mb-1 block text-[11.5px] font-medium text-mist-500">Search action</label>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="e.g. campaign.sent"
          className="rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11.5px] font-medium text-mist-500">From</label>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11.5px] font-medium text-mist-500">To</label>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-lg border border-mist-300/60 px-3 py-2 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
        />
      </div>
      <Button variant="secondary" size="sm" onClick={applyFilters}>
        Apply
      </Button>
      <Button variant="secondary" size="sm" onClick={handleExport} disabled={isExporting}>
        <IconUpload className="h-3.5 w-3.5 rotate-180" /> {isExporting ? "Exporting…" : "Export CSV"}
      </Button>
    </div>
  );
}
