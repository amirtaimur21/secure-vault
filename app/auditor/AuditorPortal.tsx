"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";
import { StatusBadge } from "@/components/StatusBadge";
import { FieldError, fieldInputClass } from "@/components/FieldError";
import {
  extractFieldErrors,
  unmaskCustomerSchema,
  type FieldErrors,
} from "@/lib/validation";
import {
  VerificationProofModal,
  type LoanVerificationProof,
} from "@/components/VerificationProofModal";

interface AuditLoan {
  id: string;
  customerName: string;
  cnicLast4: string;
  requestedAmount: number;
  termMonths: number;
  purpose: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decidedByName: string | null;
  decidedAt: string | null;
  signatureStatus: "UNSIGNED" | "VALID" | "TAMPERED";
}

interface AuditEntry {
  id: string;
  actorId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  metadataJson: string;
  prevLogHash: string;
  currentLogHash: string;
  signature: string;
  signaturePrefix: string;
  timestamp: string;
}

interface AuditorCustomer {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  cnic: string;
  monthlyIncome: string;
  bankAccount: string;
  repaymentSummary: string;
  loanCount: number;
  masked: boolean;
}

interface ChainLinkProof {
  id: string;
  action: string;
  prevHash: string;
  currentHash: string;
  prevLinkValid: boolean;
  hashMatch: boolean;
  signatureValid: boolean;
}

interface ChainCheckResult {
  valid: boolean;
  totalChecked: number;
  brokenAtId?: string;
  reason?: string;
  verifiedAt: string;
  durationMs: number;
  publicKeyFingerprint: string;
  genesisPrevHash: string | null;
  headId: string | null;
  headHash: string | null;
  chainSteps: ChainLinkProof[];
}

function prettyMetadata(rawJson: string): string {
  try {
    return JSON.stringify(JSON.parse(rawJson), null, 2);
  } catch {
    return rawJson;
  }
}

function extractStateDiff(rawJson: string): Array<{
  key: string;
  previous: unknown;
  updated: unknown;
  changed: boolean;
}> | null {
  try {
    const parsed = JSON.parse(rawJson) as {
      previousState?: Record<string, unknown> | null;
      updatedState?: Record<string, unknown> | null;
    };
    if (!parsed.previousState || !parsed.updatedState) return null;
    const keys = Array.from(
      new Set([
        ...Object.keys(parsed.previousState),
        ...Object.keys(parsed.updatedState),
      ])
    );
    return keys.map((key) => {
      const previous = parsed.previousState?.[key] ?? null;
      const updated = parsed.updatedState?.[key] ?? null;
      return {
        key,
        previous,
        updated,
        changed: String(previous ?? "") !== String(updated ?? ""),
      };
    });
  } catch {
    return null;
  }
}

type Tab = "loans" | "logs" | "customers";

function formatPkr(val: number | string) {
  const n = Number(val);
  return Number.isNaN(n) ? String(val) : `PKR ${n.toLocaleString("en-PK")}`;
}

export function AuditorPortal({
  userName,
  userEmail,
  roleLabel,
}: {
  userName: string;
  userEmail: string;
  roleLabel: string;
}) {
  const [tab, setTab] = useState<Tab>("loans");
  const [loans, setLoans] = useState<AuditLoan[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [customers, setCustomers] = useState<AuditorCustomer[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Chain verification state
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [chainResult, setChainResult] = useState<ChainCheckResult | null>(null);
  const [showChainProof, setShowChainProof] = useState(false);

  // Loan signature verify state
  const [verifyingLoanId, setVerifyingLoanId] = useState<string | null>(null);
  const [loanVerifyMap, setLoanVerifyMap] = useState<
    Record<string, { valid: boolean; message: string }>
  >({});
  const [activeLoanProof, setActiveLoanProof] =
    useState<LoanVerificationProof | null>(null);

  // Audit log detail inspector modal
  const [inspectedLog, setInspectedLog] = useState<AuditEntry | null>(null);

  // Justified unmask modal
  const [unmaskTarget, setUnmaskTarget] = useState<AuditorCustomer | null>(
    null
  );
  const [unmaskReason, setUnmaskReason] = useState("");
  const [unmaskErrors, setUnmaskErrors] = useState<FieldErrors>({});
  const [unmasking, setUnmasking] = useState(false);

  const loadAll = useCallback(async (action?: string) => {
    try {
      const logUrl = action
        ? `/api/audit-logs?action=${encodeURIComponent(action)}`
        : "/api/audit-logs";

      const [loansRes, logsRes, custRes] = await Promise.all([
        fetch("/api/loans"),
        fetch(logUrl),
        fetch("/api/customers"),
      ]);

      if (!loansRes.ok || !logsRes.ok || !custRes.ok) {
        setError("Unable to load compliance records.");
        return;
      }

      const [loansJson, logsJson, custJson] = await Promise.all([
        loansRes.json(),
        logsRes.json(),
        custRes.json(),
      ]);

      setError(null);
      setLoans(loansJson.loans ?? []);
      setLogs(logsJson.logs ?? []);
      setCustomers(custJson.customers ?? []);
    } catch {
      setError("Network error while loading compliance console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) {
        await loadAll();
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadAll]);

  async function handleVerifyChain() {
    setVerifyingChain(true);
    setError(null);
    try {
      const res = await fetch("/api/audit-logs/verify-chain");
      const data = (await res.json()) as ChainCheckResult;
      setChainResult(data);
      setShowChainProof(true);
    } catch {
      setError("Unable to run audit chain verification.");
    } finally {
      setVerifyingChain(false);
    }
  }

  async function handleVerifyLoan(loan: AuditLoan) {
    setVerifyingLoanId(loan.id);
    setError(null);
    try {
      const res = await fetch(`/api/loans/${loan.id}/verify`);
      const data = await res.json();
      setLoanVerifyMap((prev) => ({
        ...prev,
        [loan.id]: {
          valid: Boolean(data.valid),
          message: data.valid
            ? "Ed25519 signature verified"
            : "TAMPERING DETECTED",
        },
      }));
      setActiveLoanProof({
        loanId: loan.id,
        customerName: loan.customerName,
        requestedAmount: loan.requestedAmount,
        ...data,
      });
      // Refresh logs so any newly written TAMPER_ALERT appears immediately
      const logsRes = await fetch(
        actionFilter
          ? `/api/audit-logs?action=${encodeURIComponent(actionFilter)}`
          : "/api/audit-logs"
      );
      if (logsRes.ok) {
        const logsJson = await logsRes.json();
        setLogs(logsJson.logs ?? []);
      }
    } catch {
      setError("Could not verify loan signature.");
    } finally {
      setVerifyingLoanId(null);
    }
  }

  async function handleFilterChange(nextAction: string) {
    setActionFilter(nextAction);
    const url = nextAction
      ? `/api/audit-logs?action=${encodeURIComponent(nextAction)}`
      : "/api/audit-logs";
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs ?? []);
    }
  }

  async function handleUnmaskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!unmaskTarget) return;
    setError(null);

    const parsed = unmaskCustomerSchema.safeParse({ reason: unmaskReason });
    if (!parsed.success) {
      setUnmaskErrors(extractFieldErrors(parsed.error));
      return;
    }

    setUnmaskErrors({});
    setUnmasking(true);
    try {
      const res = await fetch(`/api/customers/${unmaskTarget.id}/unmask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setUnmaskErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Unable to unmask record.");
        }
        return;
      }
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === unmaskTarget.id ? { ...c, ...data.customer, masked: false } : c
        )
      );
      setUnmaskTarget(null);
      setUnmaskReason("");
      // Refresh logs to reflect AUDITOR_PII_UNMASKED
      const logsRes = await fetch("/api/audit-logs");
      if (logsRes.ok) {
        const logsJson = await logsRes.json();
        setLogs(logsJson.logs ?? []);
      }
    } catch {
      setError("Network error while unmasking record.");
    } finally {
      setUnmasking(false);
    }
  }

  const tamperedCount = loans.filter(
    (l) =>
      loanVerifyMap[l.id]?.valid === false || l.signatureStatus === "TAMPERED"
  ).length;

  const navItems: PortalNavItem[] = [
    {
      id: "loans",
      label: "Loan Integrity",
      icon: <FileCheck2 className="h-4 w-4" />,
      badge: tamperedCount,
    },
    {
      id: "logs",
      label: "Audit Trail",
      icon: <ScrollText className="h-4 w-4" />,
    },
    {
      id: "customers",
      label: "Customers",
      icon: <Users className="h-4 w-4" />,
    },
  ];

  return (
    <PortalShell
      userName={userName}
      userEmail={userEmail}
      roleLabel={roleLabel}
      pageTitle="Compliance & Audit"
      pageSubtitle="Read-only cryptographic verification of loan decisions and SHA-256 audit history."
      navItems={navItems}
      activeNav={tab}
      onNavChange={(id) => setTab(id as Tab)}
      headerActions={
        <div className="flex items-center gap-2">
          {chainResult && (
            <button
              type="button"
              onClick={() => setShowChainProof(true)}
              className="hidden sm:inline-flex rounded-xl border border-slate-800 bg-[#0b111c] px-3 py-2 text-xs font-medium text-sky-300 hover:border-sky-400/40 cursor-pointer"
            >
              View proof
            </button>
          )}
          <button
            type="button"
            onClick={handleVerifyChain}
            disabled={verifyingChain}
            className="rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50 cursor-pointer shadow-[0_0_18px_rgba(56,189,248,0.2)]"
          >
            {verifyingChain ? "Verifying..." : "Verify audit chain"}
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Audit Chain Integrity Hero Card */}
        <div className="rounded-2xl border border-sky-500/25 bg-gradient-to-r from-[#091220] to-[#0a101a] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                chainResult === null
                  ? "border-sky-400/30 bg-sky-400/10 text-sky-300"
                  : chainResult.valid
                    ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-400/35 bg-rose-500/10 text-rose-300"
              }`}
            >
              {chainResult?.valid === false ? (
                <ShieldAlert className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">
                Audit Log Hash Chain
              </p>
              {chainResult === null ? (
                <p className="text-xs text-slate-400 mt-0.5">
                  Verify every SHA-256 link and Ed25519 signature from entry #1
                  to latest.
                </p>
              ) : chainResult.valid ? (
                <p className="text-xs text-emerald-300 mt-0.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Chain intact — all {chainResult.totalChecked} signed entries
                  verified in {chainResult.durationMs} ms.
                </p>
              ) : (
                <p className="text-xs font-medium text-rose-300 mt-0.5">
                  Integrity failure at entry #{chainResult.brokenAtId}:{" "}
                  {chainResult.reason}
                </p>
              )}
            </div>
          </div>

          {chainResult && (
            <button
              type="button"
              onClick={() => setShowChainProof(true)}
              className="sm:hidden self-start rounded-xl border border-sky-400/30 bg-sky-400/10 px-3.5 py-2 text-xs font-medium text-sky-300 cursor-pointer"
            >
              View chain proof
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center text-sm text-slate-500">
            Loading compliance records...
          </div>
        ) : tab === "loans" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {loans.map((loan) => {
              const check = loanVerifyMap[loan.id];
              const isTampered =
                check?.valid === false || loan.signatureStatus === "TAMPERED";

              return (
                <div
                  key={loan.id}
                  className={`rounded-2xl border bg-[#0b111c] p-5 flex flex-col justify-between gap-4 ${
                    isTampered
                      ? "border-rose-500/40"
                      : "border-slate-800/90 hover:border-sky-500/30"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-100">
                          {loan.customerName}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          CNIC ****-{loan.cnicLast4}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          variant={
                            loan.status === "APPROVED"
                              ? "success"
                              : loan.status === "REJECTED"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {loan.status}
                        </StatusBadge>
                        {isTampered && (
                          <StatusBadge variant="danger">
                            <ShieldAlert className="h-3 w-3" />
                            Tampering detected
                          </StatusBadge>
                        )}
                        {check?.valid === true && (
                          <StatusBadge variant="success">
                            <ShieldCheck className="h-3 w-3" />
                            Verified
                          </StatusBadge>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800/80 bg-[#060a12] px-3.5 py-2.5">
                      <p className="text-base font-semibold text-sky-300">
                        {formatPkr(loan.requestedAmount)}{" "}
                        <span className="text-xs font-mono font-normal text-slate-500">
                          ({loan.termMonths} mo)
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-slate-300">
                        {loan.purpose}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                    <span className="text-xs text-slate-500">
                      {loan.decidedByName
                        ? `Decided by ${loan.decidedByName}`
                        : "Awaiting officer decision"}
                    </span>
                    {loan.status !== "PENDING" && (
                      <button
                        type="button"
                        disabled={verifyingLoanId === loan.id}
                        onClick={() => handleVerifyLoan(loan)}
                        className={`rounded-xl border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                          isTampered
                            ? "border-rose-400/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25"
                            : "border-sky-500/30 bg-sky-400/10 text-sky-300 hover:bg-sky-400/20"
                        }`}
                      >
                        {verifyingLoanId === loan.id
                          ? "Verifying..."
                          : "Verify integrity"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : tab === "logs" ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#070b12] px-5 py-3.5">
              <span className="text-sm font-medium text-slate-200">
                Append-Only Trail ({logs.length})
              </span>
              <select
                value={actionFilter}
                onChange={(e) => handleFilterChange(e.target.value)}
                className="rounded-xl border border-slate-800 bg-[#060a12] px-3 py-1.5 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
              >
                <option value="">All events</option>
                <option value="TAMPER_ALERT">TAMPER_ALERT</option>
                <option value="VIEWED_TAMPER_ALERT">VIEWED_TAMPER_ALERT</option>
                <option value="TAMPER_RESOLVED">TAMPER_RESOLVED</option>
                <option value="ACCESS_DENIED">ACCESS_DENIED</option>
                <option value="LOAN_APPROVED">LOAN_APPROVED</option>
                <option value="LOAN_REJECTED">LOAN_REJECTED</option>
                <option value="PII_LIST_ACCESSED">PII_LIST_ACCESSED</option>
                <option value="AUDITOR_PII_UNMASKED">
                  AUDITOR_PII_UNMASKED
                </option>
                <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
                <option value="LOGIN_FAILED">LOGIN_FAILED</option>
                <option value="ACCOUNT_LOCKED">ACCOUNT_LOCKED</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-[#070b12] text-xs font-medium uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Hash</th>
                    <th className="px-4 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {logs.map((entry) => {
                    const isAlert =
                      entry.action === "TAMPER_ALERT" ||
                      entry.action === "VIEWED_TAMPER_ALERT" ||
                      entry.action === "ACCESS_DENIED" ||
                      entry.action === "ACCOUNT_LOCKED";
                    return (
                      <tr key={entry.id} className="hover:bg-sky-500/[0.03]">
                        <td className="px-4 py-3 font-mono text-sky-400/80">
                          {entry.id}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-400">
                          {new Date(entry.timestamp).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-slate-200">
                            {entry.actorName}
                          </span>
                          <span className="ml-1.5 text-slate-500">
                            {entry.actorRole}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            variant={
                              entry.action === "TAMPER_RESOLVED"
                                ? "success"
                                : isAlert
                                  ? "danger"
                                  : "neutral"
                            }
                          >
                            {entry.action}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-slate-400 max-w-44 truncate">
                          {entry.targetType} · {entry.targetId.slice(0, 12)}
                        </td>
                        <td
                          className="px-4 py-3 font-mono text-slate-500"
                          title={entry.currentLogHash}
                        >
                          {entry.currentLogHash.slice(0, 10)}…
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectedLog(entry)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060a12] px-2.5 py-1 text-xs font-medium text-sky-300 hover:border-sky-400/40 cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-[#070b12] text-xs font-medium uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">CNIC</th>
                  <th className="px-5 py-3.5">Monthly income</th>
                  <th className="px-5 py-3.5">Bank account</th>
                  <th className="px-5 py-3.5 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-sky-500/[0.03]">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-100">{c.fullName}</p>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-sky-200">
                      {c.cnic}
                    </td>
                    <td className="px-5 py-3.5 text-slate-300">
                      {c.masked ? c.monthlyIncome : formatPkr(c.monthlyIncome)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-400">
                      {c.bankAccount}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {c.masked ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUnmaskTarget(c);
                            setUnmaskReason("");
                            setUnmaskErrors({});
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-sky-500/30 bg-sky-400/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-400/20 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Unmask</span>
                        </button>
                      ) : (
                        <StatusBadge variant="info">Logged view</StatusBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {unmaskTarget && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
            <form
              onSubmit={handleUnmaskSubmit}
              noValidate
              className="w-full max-w-md rounded-2xl border border-sky-500/25 bg-[#0a101a] p-6 shadow-[0_0_50px_rgba(56,189,248,0.12)] space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Audited PII Inspection
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Viewing full details for{" "}
                    <span className="text-sky-300">
                      {unmaskTarget.fullName}
                    </span>{" "}
                    will be permanently logged in the audit chain.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUnmaskTarget(null)}
                  className="rounded-lg border border-slate-800 bg-[#060a12] p-1 text-slate-400 hover:text-sky-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Compliance justification (min 10 characters)
                </label>
                <textarea
                  rows={3}
                  value={unmaskReason}
                  onChange={(e) => {
                    setUnmaskReason(e.target.value);
                    setUnmaskErrors({});
                  }}
                  placeholder="e.g. Quarterly regulatory spot-check on approved loan #..."
                  className={fieldInputClass(
                    Boolean(unmaskErrors.reason),
                    "px-3.5 py-2.5"
                  )}
                />
                <FieldError message={unmaskErrors.reason} />
              </div>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setUnmaskTarget(null)}
                  className="rounded-xl border border-slate-800 bg-[#060a12] px-4 py-2 text-xs font-medium text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={unmasking}
                  className="rounded-xl bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                >
                  {unmasking ? "Logging & unmasking..." : "Confirm & view"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Audit Log Entry Detail Inspector Modal */}
        {inspectedLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4 py-6">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-sky-500/25 bg-[#0a101a] p-6 shadow-[0_0_50px_rgba(56,189,248,0.12)] space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-sky-400">
                      Entry #{inspectedLog.id}
                    </span>
                    <StatusBadge
                      variant={
                        inspectedLog.action === "TAMPER_RESOLVED"
                          ? "success"
                          : inspectedLog.action === "TAMPER_ALERT" ||
                              inspectedLog.action === "VIEWED_TAMPER_ALERT" ||
                              inspectedLog.action === "ACCESS_DENIED" ||
                              inspectedLog.action === "ACCOUNT_LOCKED"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {inspectedLog.action}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-xs font-mono text-slate-500">
                    {new Date(inspectedLog.timestamp).toISOString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedLog(null)}
                  className="rounded-lg border border-slate-800 bg-[#060a12] p-1.5 text-slate-400 hover:border-sky-400/40 hover:text-sky-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#060a12] p-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Actor</span>
                  <span className="font-medium text-slate-100">
                    {inspectedLog.actorName} ({inspectedLog.actorRole})
                  </span>
                  {inspectedLog.actorEmail && (
                    <span className="block text-slate-400">
                      {inspectedLog.actorEmail}
                    </span>
                  )}
                  {inspectedLog.actorId && (
                    <code className="block font-mono text-[11px] text-slate-500 mt-0.5 break-all">
                      {inspectedLog.actorId}
                    </code>
                  )}
                </div>
                <div>
                  <span className="text-slate-500 block">Target</span>
                  <span className="font-medium text-sky-300">
                    {inspectedLog.targetType}
                  </span>
                  <code className="block font-mono text-[11px] text-slate-400 mt-0.5 break-all">
                    {inspectedLog.targetId}
                  </code>
                </div>
              </div>

              {(() => {
                const diffRows = extractStateDiff(inspectedLog.metadataJson);
                if (!diffRows || diffRows.length === 0) return null;
                const isTamper =
                  inspectedLog.action === "TAMPER_ALERT" ||
                  inspectedLog.action === "VIEWED_TAMPER_ALERT";
                return (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-sky-200 block">
                      State Comparison (Previous State → Updated State)
                    </span>
                    <div className="rounded-xl border border-slate-800 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#070b12] text-slate-400">
                          <tr>
                            <th className="px-3 py-2">Field</th>
                            <th className="px-3 py-2">Previous State</th>
                            <th className="px-3 py-2">Updated State</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {diffRows.map((row) => (
                            <tr
                              key={row.key}
                              className={
                                row.changed
                                  ? isTamper
                                    ? "bg-rose-950/30"
                                    : "bg-amber-950/20"
                                  : ""
                              }
                            >
                              <td className="px-3 py-2 font-mono text-slate-300">
                                {row.key}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-400 break-all">
                                {row.previous === null
                                  ? "null"
                                  : String(row.previous)}
                              </td>
                              <td
                                className={`px-3 py-2 font-mono break-all ${
                                  row.changed
                                    ? isTamper
                                      ? "font-semibold text-rose-300"
                                      : "font-medium text-emerald-300"
                                    : "text-slate-400"
                                }`}
                              >
                                {row.updated === null
                                  ? "null"
                                  : String(row.updated)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-sky-200 block">
                  Event Metadata (JSON)
                </span>
                <pre className="rounded-xl border border-slate-800 bg-[#05080f] p-3.5 text-xs font-mono text-sky-100/90 overflow-x-auto leading-relaxed">
                  {prettyMetadata(inspectedLog.metadataJson)}
                </pre>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#060a12] p-4 text-xs">
                <span className="font-medium text-sky-200 block">
                  Cryptographic Chain &amp; Signature Proof
                </span>
                <div>
                  <span className="text-slate-500 block">
                    Previous Entry Hash (prevLogHash):
                  </span>
                  <code className="font-mono text-slate-300 break-all">
                    {inspectedLog.prevLogHash}
                  </code>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    Current Entry SHA-256 Hash (currentLogHash):
                  </span>
                  <code className="font-mono text-sky-300 break-all">
                    {inspectedLog.currentLogHash}
                  </code>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    Ed25519 Signature (Base64):
                  </span>
                  <code className="font-mono text-slate-300 break-all">
                    {inspectedLog.signature}
                  </code>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectedLog(null)}
                  className="rounded-xl bg-sky-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Loan Decision Verification Proof Modal */}
        {activeLoanProof && (
          <VerificationProofModal
            proof={activeLoanProof}
            onClose={() => setActiveLoanProof(null)}
          />
        )}

        {/* Full Audit Chain Verification Proof Modal */}
        {showChainProof && chainResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4 py-6">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-sky-500/25 bg-[#0a101a] p-6 shadow-[0_0_50px_rgba(56,189,248,0.12)] space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      chainResult.valid
                        ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                        : "border-rose-400/35 bg-rose-500/10 text-rose-300"
                    }`}
                  >
                    {chainResult.valid ? (
                      <ShieldCheck className="h-5 w-5" />
                    ) : (
                      <ShieldAlert className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-100">
                        {chainResult.valid
                          ? "Audit Hash Chain Verified"
                          : "Audit Chain Tampering Detected"}
                      </h2>
                      <StatusBadge
                        variant={chainResult.valid ? "success" : "danger"}
                      >
                        {chainResult.totalChecked} entries checked
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Walked rows 1 → {chainResult.totalChecked} in{" "}
                      {chainResult.durationMs} ms · Ed25519 Key{" "}
                      <code className="font-mono text-sky-300">
                        {chainResult.publicKeyFingerprint}
                      </code>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChainProof(false)}
                  className="rounded-lg border border-slate-800 bg-[#060a12] p-1.5 text-slate-400 hover:border-sky-400/40 hover:text-sky-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!chainResult.valid && chainResult.reason && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-300">
                  Failure at Entry #{chainResult.brokenAtId}:{" "}
                  {chainResult.reason}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#060a12] p-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Genesis Anchor</span>
                  <code className="font-mono text-sky-300">
                    {chainResult.genesisPrevHash ?? "EMPTY"}
                  </code>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    Latest Head (Entry #{chainResult.headId ?? "—"})
                  </span>
                  <code className="font-mono text-slate-200 break-all">
                    {chainResult.headHash
                      ? `${chainResult.headHash.slice(0, 24)}…`
                      : "EMPTY"}
                  </code>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-sky-200">
                    Row-by-Row Link &amp; Signature Checks
                  </span>
                  {chainResult.totalChecked > chainResult.chainSteps.length && (
                    <span className="text-slate-500">
                      Showing genesis + latest{" "}
                      {chainResult.chainSteps.length - 1} of{" "}
                      {chainResult.totalChecked} rows
                    </span>
                  )}
                </div>
                <div className="rounded-xl border border-slate-800 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 bg-[#070b12] text-slate-400">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Action</th>
                        <th className="px-3 py-2">Prev → Current Hash</th>
                        <th className="px-3 py-2">SHA-256</th>
                        <th className="px-3 py-2">Ed25519</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {chainResult.chainSteps.map((step) => (
                        <tr key={step.id}>
                          <td className="px-3 py-2 font-mono text-sky-400/80">
                            {step.id}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-200">
                            {step.action}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-400 whitespace-nowrap">
                            {step.prevHash === "GENESIS"
                              ? "GENESIS"
                              : step.prevHash.slice(0, 6)}{" "}
                            → {step.currentHash.slice(0, 8)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge
                              variant={
                                step.prevLinkValid && step.hashMatch
                                  ? "success"
                                  : "danger"
                              }
                            >
                              {step.prevLinkValid && step.hashMatch
                                ? "Match"
                                : "Broken"}
                            </StatusBadge>
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge
                              variant={
                                step.signatureValid ? "success" : "danger"
                              }
                            >
                              {step.signatureValid ? "Valid" : "Invalid"}
                            </StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowChainProof(false)}
                  className="rounded-xl bg-sky-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PortalShell>
  );
}
