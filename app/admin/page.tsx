import { Suspense } from "react";
import { Role } from "@/generated/prisma/client";
import { ROLE_LABELS, requirePageSession } from "@/lib/rbac";
import { PageLoader } from "@/components/PageLoader";
import { AdminPortal } from "./AdminPortal";

async function AdminContent() {
  const { user } = await requirePageSession("/admin", {
    allowedRoles: [Role.IT_OPS],
  });

  return (
    <AdminPortal
      userName={user.fullName}
      userEmail={user.email}
      roleLabel={ROLE_LABELS[user.role]}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading IT operations..." />}>
      <AdminContent />
    </Suspense>
  );
}
