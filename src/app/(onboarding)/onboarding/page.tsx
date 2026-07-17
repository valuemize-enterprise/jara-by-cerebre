import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "./OnboardingWizard";

export default async function OnboardingPage() {
  const session = await auth();
  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { id: session!.user.workspaceId! },
  });

  return <OnboardingWizard defaultBrandName={workspace.name} />;
}
