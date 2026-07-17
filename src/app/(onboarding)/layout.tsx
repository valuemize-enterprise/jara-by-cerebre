import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

/**
 * Deliberately its own route group, not nested in (app)/layout.tsx
 * — that layout is what redirects a workspace here in the first
 * place when it has no BrandKit yet, so nesting this page inside it
 * would mean every render of /onboarding immediately redirects back
 * to /onboarding. Same reasoning as the (cerebre) route group in
 * Phase 9: a genuinely separate layout is simpler and safer than a
 * conditional inside shared code.
 */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session?.user?.workspaceId) {
    redirect(session?.user ? "/cerebre" : "/login");
  }
  if (!can(session.user.role, "manage_brand")) {
    redirect("/dashboard");
  }

  const brandKit = await prisma.brandKit.findUnique({ where: { workspaceId: session.user.workspaceId } });
  if (brandKit) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-paper-100">
      <header className="flex h-16 items-center gap-2.5 border-b border-mist-300/25 bg-white px-8">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brass">
          <span className="font-display text-[12px] font-bold text-ink-900">J</span>
        </div>
        <span className="font-display text-[14px] font-semibold text-ink-900">JARA</span>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-12">{children}</main>
    </div>
  );
}
