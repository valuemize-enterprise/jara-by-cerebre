"use client";

import { useEffect, useState, useCallback } from "react";
import { listMediaAction, uploadMediaAction, type MediaSummary } from "./actions";
import { validateImageBeforeUpload } from "@/lib/media-limits";
import { Button } from "@/components/ui/Button";
import { IconUpload } from "@/components/ui/icons";

export function ImageLibraryModal({
  onSelect,
  onClose,
}: {
  onSelect: (url: string, altText: string) => void;
  onClose: () => void;
}) {
  const [assets, setAssets] = useState<MediaSummary[] | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const refresh = useCallback(() => {
    listMediaAction().then(setAssets);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function handleFile(file: File) {
    setUploadError(null);
    const clientError = validateImageBeforeUpload(file);
    if (clientError) {
      setUploadError(clientError);
      return;
    }
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("altText", file.name.replace(/\.[^.]+$/, ""));
      const result = await uploadMediaAction(fd);
      if (!result.ok) {
        setUploadError(result.error);
        return;
      }
      refresh();
      onSelect(`/api/media/${result.asset.id}`, result.asset.altText ?? "");
      onClose();
    } catch {
      setUploadError("Something went wrong. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-6">
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        <div className="flex items-center justify-between border-b border-mist-300/25 px-6 py-4">
          <h2 className="font-display text-[16px] font-semibold text-ink-900">Choose an image</h2>
          <button
            onClick={onClose}
            className="text-[13px] font-medium text-mist-500 hover:text-ink-900"
          >
            Close
          </button>
        </div>

        <div className="border-b border-mist-300/25 p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-mist-300/60 py-8 text-center transition-colors hover:border-brass hover:bg-brass-50/40">
            <IconUpload className="h-6 w-6 text-mist-500" />
            <span className="mt-3 text-[13.5px] font-medium text-ink-900">
              {isUploading ? "Uploading…" : "Click to upload a new image"}
            </span>
            <span className="mt-1 text-[12px] text-mist-500">
              JPEG, PNG, GIF, or WebP — up to 3MB
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="hidden"
              disabled={isUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
          </label>
          {uploadError && (
            <div className="mt-3 rounded-lg border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-[12.5px] text-danger">
              {uploadError}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {assets === null ? (
            <p className="py-10 text-center text-[13px] text-mist-500">Loading your images…</p>
          ) : assets.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-mist-500">
              No images uploaded yet — add one above.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {assets.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    onSelect(`/api/media/${a.id}`, a.altText ?? "");
                    onClose();
                  }}
                  className="group aspect-square overflow-hidden rounded-lg border border-mist-300/40 bg-paper-100 transition-all hover:border-brass hover:shadow-glow"
                  title={a.filename}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/media/${a.id}`}
                    alt={a.altText ?? a.filename}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-mist-300/25 px-6 py-4 text-right">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
