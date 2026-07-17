"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { completeOnboardingAction, type SocialLinksInput } from "./actions";
import { uploadMediaAction } from "@/app/(app)/templates/[id]/edit/actions";
import { createUserAction } from "@/app/(app)/settings/users/actions";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type Step = 1 | 2 | 3;

export function OnboardingWizard({ defaultBrandName }: { defaultBrandName: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1 — brand identity
  const [brandName, setBrandName] = useState(defaultBrandName);
  const [logoLightUrl, setLogoLightUrl] = useState<string | null>(null);
  const [colorPrimary, setColorPrimary] = useState("#1a1a1a");
  const [colorAccent, setColorAccent] = useState("#2563eb");
  const [colorDark, setColorDark] = useState("#000000");
  const [colorLight, setColorLight] = useState("#ffffff");
  const [colorMuted, setColorMuted] = useState("#6b7280");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  // Step 2 — sending & legal
  const [sendingDomain, setSendingDomain] = useState("");
  const [legalDisclaimer, setLegalDisclaimer] = useState("");
  const [footerAddress, setFooterAddress] = useState("");
  const [socialLinks, setSocialLinks] = useState<SocialLinksInput>({});

  // Step 3 — invite a teammate
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("EDITOR");

  async function handleLogoUpload(file: File) {
    setIsUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const result = await uploadMediaAction(fd);
      if (result.ok) {
        setLogoLightUrl(`/api/media/${result.asset.id}`);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsUploadingLogo(false);
    }
  }

  async function handleFinish() {
    setIsBusy(true);
    setError(null);
    try {
      const result = await completeOnboardingAction({
        brandName,
        logoLightUrl,
        logoDarkUrl: logoLightUrl,
        colorPrimary,
        colorAccent,
        colorDark,
        colorLight,
        colorMuted,
        sendingDomain,
        legalDisclaimer,
        footerAddress,
        socialLinks,
      });

      if (!result.ok) {
        setError(result.error ?? "Something went wrong.");
        return;
      }

      if (inviteName.trim() && inviteEmail.trim()) {
        const fd = new FormData();
        fd.append("name", inviteName.trim());
        fd.append("email", inviteEmail.trim());
        fd.append("role", inviteRole);
        await createUserAction(
          { error: null, createdTempPassword: null, createdEmail: null, inviteEmailSent: false },
          fd
        );
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-tightest text-ink-900">
          Welcome to JARA
        </h1>
        <p className="mt-1 text-[13.5px] text-mist-700">
          A few things to set up before you send your first email — takes about two minutes.
        </p>
      </div>

      <div className="flex items-center gap-2 text-[11.5px] font-medium text-mist-500">
        {(["Brand", "Sending & legal", "Your team"] as const).map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${
                step === i + 1 ? "bg-brass text-ink-900" : i + 1 < step ? "bg-signal-500 text-white" : "bg-mist-300/30 text-mist-500"
              }`}
            >
              {i + 1 < step ? "✓" : i + 1}
            </span>
            {label}
            {i < 2 && <span className="mx-1 text-mist-300">—</span>}
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-[13px] text-danger">{error}</div>
      )}

      {step === 1 && (
        <Card className="p-6 bg-white">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Brand name</label>
              <input
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Logo</label>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-mist-300/60 p-3 hover:border-brass hover:bg-brass-50/30">
                {logoLightUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoLightUrl} alt="" className="h-10 w-10 rounded object-contain" />
                ) : (
                  <div className="h-10 w-10 rounded bg-paper-100" />
                )}
                <span className="text-[13px] font-medium text-ink-700">
                  {isUploadingLogo ? "Uploading…" : logoLightUrl ? "Change logo" : "Upload a logo"}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  className="hidden"
                  disabled={isUploadingLogo}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleLogoUpload(file);
                  }}
                />
              </label>
              <p className="mt-1 text-[11.5px] text-mist-500">Optional — you can add this later in Settings.</p>
            </div>

            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Brand colours</label>
              <div className="grid grid-cols-5 gap-2">
                {(
                  [
                    ["Primary", colorPrimary, setColorPrimary],
                    ["Accent", colorAccent, setColorAccent],
                    ["Dark", colorDark, setColorDark],
                    ["Light", colorLight, setColorLight],
                    ["Muted", colorMuted, setColorMuted],
                  ] as [string, string, (v: string) => void][]
                ).map(([label, value, setValue]) => (
                  <div key={label}>
                    <input
                      type="color"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      className="h-10 w-full cursor-pointer rounded-lg border border-mist-300/60"
                    />
                    <p className="mt-1 text-center text-[10.5px] text-mist-500">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-6">
            <Button variant="primary" size="sm" onClick={() => setStep(2)} disabled={!brandName.trim()}>
              Continue
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
                Sending domain <span className="text-mist-500">(optional for now)</span>
              </label>
              <input
                value={sendingDomain}
                onChange={(e) => setSendingDomain(e.target.value)}
                placeholder="updates.yourcompany.com"
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
              <p className="mt-1 text-[11.5px] text-mist-500">
                A dedicated subdomain, never your everyday company email domain. DNS setup happens
                on the Deliverability page once you&rsquo;re in.
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Legal disclaimer</label>
              <textarea
                value={legalDisclaimer}
                onChange={(e) => setLegalDisclaimer(e.target.value)}
                rows={3}
                placeholder="Required on every email you send — your compliance/legal team likely already has standard wording for this."
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
                Footer address <span className="text-mist-500">(optional)</span>
              </label>
              <input
                value={footerAddress}
                onChange={(e) => setFooterAddress(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">
                Social links <span className="text-mist-500">(optional)</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["linkedin", "x", "instagram", "youtube", "facebook", "website"] as const).map((key) => (
                  <input
                    key={key}
                    value={socialLinks[key] ?? ""}
                    onChange={(e) => setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={key.charAt(0).toUpperCase() + key.slice(1) + " URL"}
                    className="rounded-lg border border-mist-300/60 px-3 py-2 text-[12.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={() => setStep(3)} disabled={!legalDisclaimer.trim()}>
              Continue
            </Button>
            <button onClick={() => setStep(1)} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              ← Back
            </button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-6">
          <p className="text-[13px] font-medium text-ink-900">Invite your first teammate</p>
          <p className="mt-1 text-[12.5px] text-mist-500">Optional — you can always add more people later from Settings.</p>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Name</label>
              <input
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Email</label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[12.5px] font-medium text-ink-700">Role</label>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full rounded-lg border border-mist-300/60 bg-white px-3.5 py-2.5 text-[13.5px] focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25"
              >
                <option value="ADMIN">Admin</option>
                <option value="EDITOR">Editor</option>
                <option value="SENDER">Sender</option>
                <option value="VIEWER">Viewer</option>
              </select>
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={handleFinish} disabled={isBusy}>
              {isBusy ? "Finishing…" : inviteName.trim() ? "Invite & finish setup" : "Finish setup"}
            </Button>
            <button onClick={() => setStep(2)} className="text-[12.5px] font-medium text-mist-700 hover:text-ink-900">
              ← Back
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
