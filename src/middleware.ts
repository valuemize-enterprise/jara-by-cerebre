import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// A second, edge-safe NextAuth instance built ONLY from the config
// (no Credentials provider, no Prisma, no bcrypt) — this is what
// makes it legal to run in Middleware. See auth.config.ts for the
// full reasoning.
export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
