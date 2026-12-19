"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Users,
  X,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";
import { StatusBadge } from "@/components/StatusBadge";
import { FieldError, fieldInputClass } from "@/components/FieldError";
import {
  extractFieldErrors,
  restoreLoanSchema,
  type FieldErrors,
} from "@/lib/validation";

interface HealthData {
  status: string;
  database: { connected: boolean; engine: string; latencyMs: number };
  uptimeSeconds: number;
  activeSessions: number;
  lockedAccounts: number;
  tamperedLoans?: number;
  totalUsers: number;
  crypto: { aesKeyVersion: string; ed25519Fingerprint: string };
}

interface SecurityEvent {
  id: string;
  actorRole: string;
  actorEmail: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  mfaEnabled: boolean;
  mfaConfigured: boolean;
  failedLoginCount: number;
  lockedUntil: string | null;
  isLocked: boolean;
}

interface TamperedFieldDiff {
  field: string;
  previous: unknown;
  current: unknown;
}

interface TamperedLoanIncident {
  loanId: string;
  currentStatus: string;
  changedFields: TamperedFieldDiff[];
  storedHash: string | null;
  recomputedHash: string;
  sourceAuditLogId: string | null;
  canRestore: boolean;
  restoreBlockedReason: string | null;
}

type Tab = "users" | "tamper" | "events";

export function AdminPortal({
  userName,
  userEmail,
  roleLabel,
}: {
  userName: string;
  userEmail: string;
  roleLabel: string;
}) {
  const [tab, setTab] = useState<Tab>("users");
  const [health, setHealth] = useState<HealthData | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [tamperedLoans, setTamperedLoans] = useState<TamperedLoanIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Tamper recovery modal
  const [restoreTarget, setRestoreTarget] =
    useState<TamperedLoanIncident | null>(null);
  const [restoreReason, setRestoreReason] = useState("");
  const [restoreErrors, setRestoreErrors] = useState<FieldErrors>({});
  const [restoring, setRestoring] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [healthRes, eventsRes] = await Promise.all([
        fetch("/api/admin/health"),
        fetch("/api/admin/security-events"),
      ]);
      if (!healthRes.ok || !eventsRes.ok) {
        setError("Unable to load IT Operations metrics.");
        return;
      }
      const [healthJson, eventsJson] = await Promise.all([
        healthRes.json(),
        eventsRes.json(),
      ]);
      setError(null);
      setHealth(healthJson);
      setEvents(eventsJson.events ?? []);
      setUsers(eventsJson.users ?? []);
      setTamperedLoans(eventsJson.tamperedLoans ?? []);
    } catch {
      setError("Network error while loading system status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) {
        await loadData();
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadData]);

  async function handleUnlock(userId: string) {
    setUnlockingId(userId);
    setError(null);
    setToast(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}/unlock`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Unable to unlock account.");
        return;
      }
      setToast(data.message ?? "Account unlocked.");
      await loadData();
    } catch {
      setError("Network error while unlocking account.");
    } finally {
      setUnlockingId(null);
    }
  }

  async function handleRestoreSubmit(e: FormEvent) {
    e.preventDefault();
    if (!restoreTarget) return;
    setError(null);
    setToast(null);

    const parsed = restoreLoanSchema.safeParse({ reason: restoreReason });
    if (!parsed.success) {
      setRestoreErrors(extractFieldErrors(parsed.error));
      return;
    }

    setRestoreErrors({});
    setRestoring(true);
    try {
      const res = await fetch(
        `/api/admin/loans/${restoreTarget.loanId}/restore`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setRestoreErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Unable to restore loan record.");
          setRestoreTarget(null);
        }
        return;
      }

      setRestoreTarget(null);
      setRestoreReason("");
      setToast(
        data.message ??
          "Loan record restored to its verified Ed25519-signed state."
      );
      await loadData();
    } catch {
      setError("Network error while restoring tampered loan.");
    } finally {
      setRestoring(false);
    }
  }

  const navItems: PortalNavItem[] = [
    {
      id: "users",
      label: "Accounts",
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: "tamper",
      label: "Tamper Recovery",
      icon: <ShieldAlert className="h-4 w-4" />,
      badge: tamperedLoans.length,
    },
    {
      id: "events",
      label: "Security Events",
      icon: <Activity className="h-4 w-4" />,
    },
  ];

  return (
    <PortalShell
      userName={userName}
      userEmail={userEmail}
      roleLabel={roleLabel}
      pageTitle="IT Operations"
      pageSubtitle="System health, account lockouts, tamper recovery, and security alerts (zero customer PII)."
      navItems={navItems}
      activeNav={tab}
      onNavChange={(id) => setTab(id as Tab)}
      headerActions={
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-400/10 px-3 py-2 text-xs font-medium text-sky-300 hover:bg-sky-400/20 cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      }
    >
      <div className="space-y-6">
        {health && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-800 border-t-2 border-t-emerald-400 bg-[#0b111c] p-4">
              <p className="text-xs text-slate-400">Database</p>
              <p className="mt-1.5 text-sm font-semibold text-emerald-300">
                {health.database.engine}
              </p>
              <p className="text-xs font-mono text-slate-500 mt-0.5">
                {health.database.latencyMs} ms ping
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 border-t-2 border-t-sky-400 bg-[#0b111c] p-4">
              <p className="text-xs text-slate-400">Active sessions</p>
              <p className="mt-1.5 text-2xl font-semibold text-sky-300">
                {health.activeSessions}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 border-t-2 border-t-rose-400 bg-[#0b111c] p-4">
              <p className="text-xs text-slate-400">Locked accounts</p>
              <p
                className={`mt-1.5 text-2xl font-semibold ${
                  health.lockedAccounts > 0 ? "text-rose-400" : "text-slate-100"
                }`}
              >
                {health.lockedAccounts}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 border-t-2 border-t-sky-400 bg-[#0b111c] p-4">
              <p className="text-xs text-slate-400">Key status</p>
              <p className="mt-1.5 text-sm font-semibold text-slate-100">
                AES {health.crypto.aesKeyVersion}
              </p>
              <p className="text-xs font-mono text-sky-400/80 mt-0.5 truncate">
                Ed25519 {health.crypto.ed25519Fingerprint.slice(0, 10)}
              </p>
            </div>
          </div>
        )}

        {tamperedLoans.length > 0 && tab !== "tamper" && (
          <div className="flex flex-col gap-3 rounded-2xl border border-rose-500/35 bg-rose-950/25 px-4 py-3.5 text-sm text-rose-200 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                <strong className="text-rose-300">
                  {tamperedLoans.length}
                </strong>{" "}
                signed loan{" "}
                {tamperedLoans.length === 1 ? "record fails" : "records fail"}{" "}
                Ed25519 signature verification and can be restored from the
                signed audit trail.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("tamper")}
              className="self-start rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 cursor-pointer sm:self-auto"
            >
              Open Tamper Recovery
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center text-sm text-slate-500">
            Loading IT Operations console...
          </div>
        ) : tab === "users" ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-[#070b12] text-xs font-medium uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">MFA</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-sky-500/[0.03]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-100">{u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-sky-300">
                      {u.role}
                    </td>
                    <td className="px-5 py-3.5">
                      {u.mfaConfigured ? (
                        <StatusBadge variant="success">Enrolled</StatusBadge>
                      ) : u.mfaEnabled ? (
                        <StatusBadge variant="warning">
                          Pending setup
                        </StatusBadge>
                      ) : (
                        <StatusBadge variant="neutral">Optional</StatusBadge>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {u.isLocked ? (
                        <StatusBadge variant="danger">
                          Locked ({u.failedLoginCount} failed)
                        </StatusBadge>
                      ) : (
                        <StatusBadge variant="success">Active</StatusBadge>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.isLocked || u.failedLoginCount > 0 ? (
                        <button
                          type="button"
                          disabled={unlockingId === u.id}
                          onClick={() => handleUnlock(u.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                        >
                          <Unlock className="h-3.5 w-3.5" />
                          <span>
                            {unlockingId === u.id ? "Unlocking..." : "Unlock"}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "tamper" ? (
          <div className="space-y-4">
            {tamperedLoans.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-100">
                  No active tampering detected
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  All signed loan records pass Ed25519 signature verification.
                </p>
              </div>
            ) : (
              tamperedLoans.map((incident) => (
                <div
                  key={incident.loanId}
                  className="rounded-2xl border border-rose-500/35 bg-[#0b111c] p-5 space-y-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge variant="danger">
                          <ShieldAlert className="h-3 w-3" />
                          Tampering detected
                        </StatusBadge>
                        <StatusBadge variant="neutral">
                          Status: {incident.currentStatus}
                        </StatusBadge>
                        {incident.sourceAuditLogId && (
                          <StatusBadge variant="info">
                            Baseline: AuditLog #{incident.sourceAuditLogId}
                          </StatusBadge>
                        )}
                      </div>
                      <p className="font-mono text-xs text-sky-200 pt-1">
                        Loan ID: {incident.loanId}{" "}
                        <span className="text-slate-500">
                          · Zero customer PII
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!incident.canRestore}
                      onClick={() => {
                        setRestoreTarget(incident);
                        setRestoreReason("");
                        setRestoreErrors({});
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer shrink-0 self-start"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restore verified snapshot</span>
                    </button>
                  </div>

                  {incident.changedFields.length > 0 && (
                    <div className="rounded-xl border border-slate-800 overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#070b12] text-slate-400">
                          <tr>
                            <th className="px-3.5 py-2 font-medium">Field</th>
                            <th className="px-3.5 py-2 font-medium">
                              Verified Signed Value
                            </th>
                            <th className="px-3.5 py-2 font-medium">
                              Tampered DB Value
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 font-mono">
                          {incident.changedFields.map((diff) => (
                            <tr key={diff.field}>
                              <td className="px-3.5 py-2 font-sans font-medium text-slate-200">
                                {diff.field}
                              </td>
                              <td className="px-3.5 py-2 text-emerald-300 bg-emerald-950/20">
                                {String(diff.previous ?? "—")}
                              </td>
                              <td className="px-3.5 py-2 text-rose-300 bg-rose-950/25">
                                {String(diff.current ?? "—")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="grid gap-2 text-[11px] font-mono text-slate-500 sm:grid-cols-2">
                    <p className="truncate">
                      Stored SHA-256: {incident.storedHash ?? "missing"}
                    </p>
                    <p className="truncate">
                      Current SHA-256: {incident.recomputedHash}
                    </p>
                  </div>

                  {!incident.canRestore && incident.restoreBlockedReason && (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      Restore blocked: {incident.restoreBlockedReason}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] overflow-x-auto">
            {events.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No security incidents recorded yet.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-[#070b12] text-xs font-medium uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Time</th>
                    <th className="px-5 py-3.5">Event</th>
                    <th className="px-5 py-3.5">Actor</th>
                    <th className="px-5 py-3.5">Target</th>
                    <th className="px-5 py-3.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-sky-500/[0.03]">
                      <td className="px-5 py-3 whitespace-nowrap text-slate-400">
                        {new Date(ev.timestamp).toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge
                          variant={
                            ev.action === "TAMPER_RESOLVED"
                              ? "success"
                              : ev.action === "USER_UNLOCKED"
                                ? "info"
                                : "danger"
                          }
                        >
                          {ev.action}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-3 text-slate-200">
                        {ev.actorEmail ?? ev.actorRole}
                      </td>
                      <td className="px-5 py-3 text-sky-300/80">
                        {ev.targetType}
                      </td>
                      <td className="px-5 py-3 font-mono text-slate-400 max-w-xs truncate">
                        {String(
                          ev.metadata.reason ??
                            ev.metadata.ipAddress ??
                            JSON.stringify(ev.metadata)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {restoreTarget && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
            <form
              onSubmit={handleRestoreSubmit}
              noValidate
              className="w-full max-w-md rounded-2xl border border-sky-500/25 bg-[#0a101a] p-6 shadow-[0_0_50px_rgba(56,189,248,0.12)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Restore Verified Loan Snapshot
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-sky-300">
                    {restoreTarget.loanId} · AuditLog #
                    {restoreTarget.sourceAuditLogId}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRestoreTarget(null)}
                  className="rounded-lg border border-slate-800 bg-[#060a12] p-1 text-slate-400 hover:text-sky-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 rounded-xl border border-slate-800 bg-[#060a12] p-3.5 text-xs text-slate-300 space-y-1.5">
                <p>
                  Restores only fields verified against the stored Ed25519
                  signature and appends a signed{" "}
                  <span className="font-mono font-medium text-sky-300">
                    TAMPER_RESOLVED
                  </span>{" "}
                  entry.
                </p>
                {restoreTarget.changedFields.map((diff) => (
                  <p key={diff.field} className="font-mono text-[11px]">
                    {diff.field}:{" "}
                    <span className="text-rose-400">
                      {String(diff.current)}
                    </span>{" "}
                    →{" "}
                    <span className="text-emerald-300 font-semibold">
                      {String(diff.previous)}
                    </span>
                  </p>
                ))}
              </div>

              <div className="mt-4">
                <label
                  htmlFor="restore-reason"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Incident resolution note{" "}
                  <span className="text-rose-400">*</span> (logged in AuditLog)
                </label>
                <textarea
                  id="restore-reason"
                  rows={3}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(restoreErrors.reason)}
                  value={restoreReason}
                  onChange={(e) => {
                    setRestoreReason(e.target.value);
                    setRestoreErrors({});
                  }}
                  placeholder="e.g., Reverted unauthorized SQL/Studio amount modification after incident review..."
                  className={fieldInputClass(
                    Boolean(restoreErrors.reason),
                    "px-3.5 py-2.5"
                  )}
                />
                <FieldError message={restoreErrors.reason} />
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRestoreTarget(null)}
                  className="rounded-xl border border-slate-800 bg-[#060a12] px-4 py-2 text-xs font-medium text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={restoring}
                  className="rounded-xl bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                >
                  {restoring ? "Restoring..." : "Confirm restore"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
