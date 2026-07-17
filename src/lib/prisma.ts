import { PrismaClient } from "@prisma/client";

// Standard Next.js singleton pattern: in dev, hot-reloading would
// otherwise create a fresh PrismaClient (and a fresh connection
// pool) on every file save. Stash it on `globalThis` so it survives
// reloads. In production this branch never matters — one instance
// per server process.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
