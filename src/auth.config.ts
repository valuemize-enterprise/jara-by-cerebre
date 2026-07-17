import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";

/**
 * auth.config.ts
 * ─────────────────────────────────────────────────────────────
 * Deliberately split from auth.ts. Next.js Middleware runs on the
 * Edge runtime, which cannot load Prisma's engine or bcrypt's
 * native-adjacent crypto calls. This file holds everything
 * middleware needs (the route-gating logic, the JWT/session
 * shape) WITHOUT the Credentials provider — auth.ts adds that
 * provider on top of this config for use in Server Components,
 * Route Handlers, and Server Actions, which run in the Node
 * runtime where Prisma and bcrypt are fine.
 *
 * If a future phase adds a provider or callback that touches the
 * database, it belongs in auth.ts, not here.
 */

// Exact-match public pages, plus path PREFIXES for API routes that
// are public by design and were never reachable without this fix —
// found during Phase 11's hardening pass, not before. Middleware's
// matcher (see middleware.ts) applies to virtually every request,
// and every one of these routes needs to accept a request with NO
// NextAuth session at all:
//   - /api/media, /api/unsubscribe: recipients' email clients and
//     browsers have no session and never will.
//   - /api/webhooks: Resend's own servers call this — it checks its
//     own HMAC signature (src/lib/send/webhook-verify.ts) instead.
//   - /api/health: a public uptime check by design.
//   - /api/cron: an external scheduler calls these — they check
//     their own CRON_SECRET bearer token internally. Before this
//     fix, that internal check could never even run: middleware
//     would reject the unauthenticated request first and the route
//     handler's own auth logic never executed.
const PUBLIC_PATHS = ["/", "/login"];
const PUBLIC_PATH_PREFIXES = [
  "/api/auth",
  "/api/media",
  "/api/unsubscribe",
  "/api/webhooks",
  "/api/health",
  "/api/cron",
];

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [], // populated in auth.ts
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isPublic =
        PUBLIC_PATHS.includes(pathname) ||
        PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
      if (isPublic) return true;
      return !!auth?.user;
    },
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id as string;
        token.role = user.role as Role;
        token.workspaceId = (user as { workspaceId: string | null }).workspaceId;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.role = token.role as Role;
        session.user.workspaceId = token.workspaceId as string | null;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
