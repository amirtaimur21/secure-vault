import { Suspense } from "react";
import { Role } from "@/generated/prisma/client";
import { ROLE_LABELS, requirePageSession } from "@/lib/rbac";
import { PageLoader } from "@/components/PageLoader";
import { OfficerPortal } from "./OfficerPortal";

async function OfficerContent() {
  const { user } = await requirePageSession("/officer", {
    allowedRoles: [Role.LOAN_OFFICER],
  });

  return (
    <OfficerPortal
      userName={user.fullName}
      userEmail={user.email}
      roleLabel={ROLE_LABELS[user.role]}
    />
  );
}

export default function OfficerPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading loan queue..." />}>
      <OfficerContent />
    </Suspense>
  );
}
