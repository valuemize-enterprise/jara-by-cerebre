/**
 * Runs during production builds on Vercel (see "vercel-build" in
 * package.json), straight after `prisma migrate deploy`. Seeds the
 * starting data only when the database has no users yet, so a fresh
 * database gets the block library, templates, demo workspace and
 * logins on its first deploy, and every later deploy leaves real data
 * alone.
 */
import { PrismaClient } from "@prisma/client";
import { execSync } from "node:child_process";

async function main() {
  const prisma = new PrismaClient();
  try {
    const users = await prisma.user.count();
    if (users > 0) {
      console.log(`[seed-if-empty] ${users} user(s) already exist; skipping seed.`);
      return;
    }
    console.log("[seed-if-empty] Empty database; running prisma/seed.ts");
  } finally {
    await prisma.$disconnect();
  }
  execSync("tsx prisma/seed.ts", { stdio: "inherit" });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
