import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

/**
 * Deliberately its own route group with its own guard, not nested
 * inside (app)/layout.tsx — that layout is built entirely around a
 * workspace existing (fetches BrandKit, Licence, etc. for
 * `user.workspaceId`), which a SUPER_ADMIN session never has by
 * design. Keeping this separate avoids awkwardly retrofitting a
 * workspace-shaped layout to serve a user with no workspace, and
 * makes the boundary from Phase 1 literal: SUPER_ADMIN's own pages
 * live in code that never touches a client's workspace data at all.
 */
export default async function CerebreLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-ink-900">
      <header className="flex h-16 items-center justify-between border-b border-white/10 px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brass">
            <span className="font-display text-[12px] font-bold text-ink-900">J</span>
          </div>
          <span className="font-display text-[14px] font-semibold text-white">
            JARA <span className="font-normal text-white/50">Cerebre Portal</span>
          </span>
        </div>
        <form
          action={async () => {
            "use server";
            try {
              await signOut({ redirectTo: "/login" });
            } catch {
              // signOut redirects; if it fails, the page still works
            }
          }}
        >
          <button type="submit" className="text-[12.5px] font-medium text-white/60 hover:text-white">
            Sign out
          </button>
        </form>
      </header>
      <main className="px-8 py-10">{children}</main>
    </div>
  );
}
