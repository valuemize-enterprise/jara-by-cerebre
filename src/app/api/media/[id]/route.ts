import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Deliberately public, no session check. Every image referenced by
 * a compiled template ends up embedded in an email sent to an
 * external recipient's inbox — Outlook, Gmail, whatever they use has
 * no JARA session and never will. If this route required auth, every
 * image in every sent email would show as broken the moment it left
 * the platform.
 *
 * The practical consequence: don't upload anything through the
 * Image Library that shouldn't be able to end up in an external
 * inbox. IDs are non-sequential (cuid), which is obscurity, not
 * access control — treat every uploaded image as "will eventually
 * be public," not as protected.
 */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  let asset;
  try {
    asset = await prisma.mediaAsset.findUnique({
      where: { id: params.id },
      select: { data: true, mimeType: true },
    });
  } catch {
    return new NextResponse("Internal server error", { status: 500 });
  }

  if (!asset) {
    return new NextResponse("Not found", { status: 404 });
  }

  return new NextResponse(asset.data, {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
