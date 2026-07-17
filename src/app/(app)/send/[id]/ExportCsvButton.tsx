"use client";

import { useState } from "react";
import { exportCampaignCsvAction } from "./actions";
import { Button } from "@/components/ui/Button";
import { IconUpload } from "@/components/ui/icons";

export function ExportCsvButton({ campaignId, campaignName }: { campaignId: string; campaignName: string }) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      const csv = await exportCampaignCsvAction(campaignId);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${campaignName.replace(/[^a-z0-9]+/gi, "_")}_send_report.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={handleExport} disabled={isExporting}>
      <IconUpload className="h-3.5 w-3.5 rotate-180" /> {isExporting ? "Exporting…" : "Export CSV"}
    </Button>
  );
}
