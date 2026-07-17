import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { can, assertCan, type Action } from "@/lib/permissions";

/**
 * Use in Server Components / Route Handlers that require a signed-in
 * user. Middleware already blocks unauthenticated requests to
 * protected paths, so hitting the redirect here should be rare —
 * this is the belt-and-braces check, not the primary gate.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  return session;
}

/**
 * Use when a page or action requires a specific permission, not
 * just "signed in." Throws PermissionError (caught by the nearest
 * error boundary) rather than silently redirecting — a logged-in
 * Sender hitting an Admin-only page should see "you don't have
 * access," not a confusing bounce to login.
 */
export async function requireRole(action: Action) {
  const session = await requireSession();
  assertCan(session.user.role, action);
  return session;
}

/** Non-throwing variant for conditional UI rendering. */
export async function sessionCan(action: Action): Promise<boolean> {
  const session = await auth();
  return can(session?.user?.role, action);
}
