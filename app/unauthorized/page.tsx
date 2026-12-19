import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { inspectPageSession } from "@/lib/session";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/rbac";
import { PageLoader } from "@/components/PageLoader";

async function UnauthorizedContent() {
  const inspection = await inspectPageSession("/unauthorized");
  const isAuthed = inspection.status === "AUTHENTICATED";
  const backHref = isAuthed ? ROLE_HOME[inspection.user.role] : "/login";
  const roleLabel = isAuthed ? ROLE_LABELS[inspection.user.role] : null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05070b] px-4">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/25 bg-[#0b111c] p-8 text-center shadow-[0_0_40px_rgba(0,0,0,0.65)]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-400">
          403 · Access Restricted
        </p>
        <h1 className="mt-2 text-xl font-semibold text-slate-100">
          You don&apos;t have access to this portal
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {roleLabel
            ? `Your account is signed in as ${roleLabel}. This attempt has been recorded in the audit log.`
            : "You do not have permission to view this page."}
        </p>
        <div className="mt-6">
          <Link
            href={backHref}
            className="inline-flex items-center justify-center rounded-xl bg-sky-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
          >
            {isAuthed ? "Return to my portal" : "Go to sign in"}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function UnauthorizedPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <UnauthorizedContent />
    </Suspense>
  );
}
