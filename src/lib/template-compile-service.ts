import { prisma } from "@/lib/prisma";
import { compileTemplate, type CompositionBlock } from "@/lib/template-renderer";

/**
 * The renderer itself (template-renderer.ts) is deliberately free of
 * Prisma imports so the Design Studio can import compileTemplate
 * directly into a client component for instant, no-round-trip
 * preview updates. This file is the server-side counterpart — the
 * one place that fetches the block library + brand kit from the
 * database and calls the same renderer for anything that needs to
 * happen server-side (saving, creating a new template).
 */
export async function compileForWorkspace(
  workspaceId: string,
  composition: CompositionBlock[]
): Promise<string> {
  const [blocks, brand] = await Promise.all([
    prisma.block.findMany(),
    prisma.brandKit.findUniqueOrThrow({ where: { workspaceId } }),
  ]);

  const blockMap = new Map<string, { htmlPartial: string }>(
    blocks.map((b: { id: string; htmlPartial: string }) => [b.id, { htmlPartial: b.htmlPartial }])
  );
  return compileTemplate(composition, blockMap, brand);
}
