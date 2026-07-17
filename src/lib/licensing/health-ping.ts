import { prisma } from "@/lib/prisma";
import { getLicenceState } from "@/lib/licence";
import type { LicenceStatus } from "@prisma/client";

/**
 * Health pings
 * ─────────────────────────────────────────────────────────────
 * Only meaningful for a genuinely self-hosted deployment — the v3
 * blueprint's own framing: "anonymous health pings — app up/down,
 * error rates, licence status. Never content, never contacts."
 * A normal Cerebre-hosted workspace doesn't need this at all: Cerebre
 * already has direct database access to every workspace it hosts, so
 * there's nothing for that workspace to "phone home" about. This is
 * why `CEREBRE_TELEMETRY_URL` is unset by default and this function
 * is a no-op unless a deployment deliberately configures it — the
 * self-hosted case opts in, the hosted case doesn't need to.
 *
 * Deliberately narrow payload: no contact data, no template content,
 * no campaign details — just enough for Cerebre to know a deployment
 * is alive and what its licence situation is, matching the blueprint
 * promise word for word.
 */
export async function sendHealthPing(): Promise<{ sent: boolean; reason?: string }> {
  const telemetryUrl = process.env.CEREBRE_TELEMETRY_URL;
  if (!telemetryUrl) {
    return { sent: false, reason: "No CEREBRE_TELEMETRY_URL configured — normal for a Cerebre-hosted deployment." };
  }

  const licences = await prisma.licence.findMany({ include: { tier: true } });
  const licenceStatuses = licences.map((l) => ({
    tierName: l.tier.name,
    state: getLicenceState(l.expiresAt, l.status).isRestricted ? "restricted" : "active",
  }));

  const payload = {
    timestamp: new Date().toISOString(),
    appUp: true,
    licenceStatuses,
  };

  try {
    const res = await fetch(telemetryUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { sent: res.ok, reason: res.ok ? undefined : `Telemetry endpoint returned ${res.status}.` };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : "Network error sending health ping." };
  }
}
