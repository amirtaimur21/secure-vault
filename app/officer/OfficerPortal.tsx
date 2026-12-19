"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  FileText,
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
  loanDecisionSchema,
  type FieldErrors,
} from "@/lib/validation";
import {
  VerificationProofModal,
  type LoanVerificationProof,
} from "@/components/VerificationProofModal";

interface OfficerLoan {
  id: string;
  customerProfileId: string;
  customerName: string;
  customerEmail: string;
  cnicLast4: string;
  requestedAmount: number;
  termMonths: number;
  purpose: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNotes: string | null;
  signatureStatus: "UNSIGNED" | "VALID" | "TAMPERED";
  createdAt: string;
}

interface DecryptedCustomer {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  cnic: string;
  monthlyIncome: string;
  bankAccount: string;
  repaymentSummary: string;
  loanCount: number;
}

type Tab = "loans" | "customers";
type Filter = "ALL" | "PENDING" | "DECIDED";

function formatPkr(value: number | string) {
  const num = Number(value);
  return Number.isNaN(num) ? String(value) : `PKR ${num.toLocaleString("en-PK")}`;
}

export function OfficerPortal({
  userName,
  userEmail,
  roleLabel,
}: {
  userName: string;
  userEmail: string;
  roleLabel: string;
}) {
  const [tab, setTab] = useState<Tab>("loans");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [loans, setLoans] = useState<OfficerLoan[]>([]);
  const [customers, setCustomers] = useState<DecryptedCustomer[]>([]);
  const [customersLoaded, setCustomersLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Decision modal
  const [activeLoan, setActiveLoan] = useState<OfficerLoan | null>(null);
  const [decisionNotes, setDecisionNotes] = useState("");
  const [decisionErrors, setDecisionErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  // Per-loan verify results
  const [verifyingLoanId, setVerifyingLoanId] = useState<string | null>(null);
  const [verifyMap, setVerifyMap] = useState<
    Record<string, { valid: boolean; message: string }>
  >({});
  const [activeLoanProof, setActiveLoanProof] =
    useState<LoanVerificationProof | null>(null);

  const loadLoans = useCallback(async () => {
    try {
      const res = await fetch("/api/loans");
      if (!res.ok) {
        setError("Unable to load loan applications.");
        return;
      }
      const data = await res.json();
      setError(null);
      setLoans(data.loans ?? []);
    } catch {
      setError("Network error while loading loans.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCustomers = useCallback(async () => {
    try {
      const res = await fetch("/api/customers");
      if (!res.ok) {
        setError("Unable to load customer records.");
        return;
      }
      const data = await res.json();
      setError(null);
      setCustomers(data.customers ?? []);
      setCustomersLoaded(true);
    } catch {
      setError("Network error while loading customer records.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      if (active) {
        await loadLoans();
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadLoans]);

  function handleTabChange(nextTab: Tab) {
    setTab(nextTab);
    if (nextTab === "customers" && !customersLoaded) {
      void loadCustomers();
    }
  }

  async function handleDecide(status: "APPROVED" | "REJECTED") {
    if (!activeLoan) return;
    setError(null);
    setToast(null);

    const parsed = loanDecisionSchema.safeParse({ status, decisionNotes });
    if (!parsed.success) {
      setDecisionErrors(extractFieldErrors(parsed.error));
      return;
    }

    setDecisionErrors({});
    setSubmitting(true);
    try {
      const res = await fetch(`/api/loans/${activeLoan.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setDecisionErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Unable to save decision.");
        }
        return;
      }
      setActiveLoan(null);
      setDecisionNotes("");
      setToast(
        `Loan ${status === "APPROVED" ? "approved" : "rejected"} and signed with Ed25519.`
      );
      await loadLoans();
    } catch {
      setError("Network error while submitting decision.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(loan: OfficerLoan) {
    setVerifyingLoanId(loan.id);
    try {
      const res = await fetch(`/api/loans/${loan.id}/verify`);
      const data = await res.json();
      setVerifyMap((prev) => ({
        ...prev,
        [loan.id]: {
          valid: Boolean(data.valid),
          message: data.valid ? "Signature valid" : "Tampering detected",
        },
      }));
      setActiveLoanProof({
        loanId: loan.id,
        customerName: loan.customerName,
        requestedAmount: loan.requestedAmount,
        ...data,
      });
    } catch {
      setError("Could not verify loan signature.");
    } finally {
      setVerifyingLoanId(null);
    }
  }

  const pendingCount = loans.filter((l) => l.status === "PENDING").length;
  const approvedCount = loans.filter((l) => l.status === "APPROVED").length;

  const visibleLoans = loans.filter((l) => {
    if (filter === "PENDING") return l.status === "PENDING";
    if (filter === "DECIDED") return l.status !== "PENDING";
    return true;
  });

  const navItems: PortalNavItem[] = [
    {
      id: "loans",
      label: "Loan Queue",
      icon: <FileText className="h-4 w-4" />,
      badge: pendingCount,
    },
    {
      id: "customers",
      label: "Customer Records",
      icon: <Users className="h-4 w-4" />,
    },
  ];

  return (
    <PortalShell
      userName={userName}
      userEmail={userEmail}
      roleLabel={roleLabel}
      pageTitle="Loan Operations"
      pageSubtitle="Review customer applications and issue Ed25519-signed lending decisions."
      navItems={navItems}
      activeNav={tab}
      onNavChange={(id) => handleTabChange(id as Tab)}
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-800 border-l-2 border-l-sky-400 bg-[#0b111c] p-5">
            <p className="text-xs font-medium text-slate-400">Pending review</p>
            <p className="mt-1.5 text-2xl font-semibold text-sky-300">
              {pendingCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 border-l-2 border-l-emerald-400 bg-[#0b111c] p-5">
            <p className="text-xs font-medium text-slate-400">Approved loans</p>
            <p className="mt-1.5 text-2xl font-semibold text-emerald-300">
              {approvedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 border-l-2 border-l-slate-500 bg-[#0b111c] p-5">
            <p className="text-xs font-medium text-slate-400">
              Total applications
            </p>
            <p className="mt-1.5 text-2xl font-semibold text-slate-100">
              {loans.length}
            </p>
          </div>
        </div>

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

        {tab === "loans" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-200">
                Applications ({visibleLoans.length})
              </span>
              <div className="inline-flex rounded-xl border border-slate-800 bg-[#080d16] p-1 text-xs">
                {(["ALL", "PENDING", "DECIDED"] as Filter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer ${
                      filter === f
                        ? "bg-sky-400 text-slate-950 font-semibold"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {f === "ALL" ? "All" : f === "PENDING" ? "Pending" : "Decided"}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center text-sm text-slate-500">
                Loading loan queue...
              </div>
            ) : visibleLoans.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center text-sm text-slate-500">
                No loan applications match this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {visibleLoans.map((loan) => {
                  const verifyInfo = verifyMap[loan.id];
                  const isTampered =
                    verifyInfo?.valid === false ||
                    loan.signatureStatus === "TAMPERED";

                  return (
                    <div
                      key={loan.id}
                      className={`rounded-2xl border bg-[#0b111c] p-5 flex flex-col justify-between gap-4 transition ${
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
                              {loan.status === "APPROVED"
                                ? "Approved"
                                : loan.status === "REJECTED"
                                  ? "Rejected"
                                  : "Pending"}
                            </StatusBadge>
                            {isTampered && (
                              <StatusBadge variant="danger">
                                <ShieldAlert className="h-3 w-3" />
                                Tampering detected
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

                        {loan.decisionNotes && (
                          <p className="text-xs text-slate-400">
                            Note: {loan.decisionNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
                        <span className="text-[11px] text-slate-500">
                          {loan.decidedByName
                            ? `By ${loan.decidedByName}`
                            : "Awaiting decision"}
                        </span>

                        {loan.status === "PENDING" &&
                        loan.signatureStatus === "UNSIGNED" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveLoan(loan);
                              setDecisionNotes("");
                              setDecisionErrors({});
                            }}
                            className="rounded-xl bg-sky-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-300 cursor-pointer"
                          >
                            Review &amp; decide
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={verifyingLoanId === loan.id}
                            onClick={() => handleVerify(loan)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-400/10 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-400/20 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>
                              {verifyingLoanId === loan.id
                                ? "Verifying..."
                                : verifyInfo
                                  ? verifyInfo.message
                                  : "Verify signature"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-sky-400" />
                Decrypted PII views are logged to the compliance audit trail.
              </span>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0b111c] overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-[#070b12] text-xs font-medium uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Customer</th>
                    <th className="px-5 py-3.5">CNIC</th>
                    <th className="px-5 py-3.5">Monthly income</th>
                    <th className="px-5 py-3.5">Bank account</th>
                    <th className="px-5 py-3.5">Repayment history</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-sky-500/[0.03]">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-100">
                          {c.fullName}
                        </p>
                        <p className="text-xs text-slate-500">{c.email}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-sky-200 whitespace-nowrap">
                        {c.cnic}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-200 font-medium">
                        {formatPkr(c.monthlyIncome)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-400 whitespace-nowrap">
                        {c.bankAccount}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400 max-w-xs">
                        {c.repaymentSummary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeLoan && (
          <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4">
            <div className="w-full max-w-md rounded-2xl border border-sky-500/25 bg-[#0a101a] p-6 shadow-[0_0_50px_rgba(56,189,248,0.12)]">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-100">
                    Review Loan Application
                  </h2>
                  <p className="mt-0.5 text-xs text-sky-300">
                    {activeLoan.customerName} ·{" "}
                    {formatPkr(activeLoan.requestedAmount)} (
                    {activeLoan.termMonths} months)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveLoan(null)}
                  className="rounded-lg border border-slate-800 bg-[#060a12] p-1 text-slate-400 hover:border-sky-400/40 hover:text-sky-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 rounded-xl border border-slate-800 bg-[#060a12] p-3.5 text-sm text-slate-300">
                {activeLoan.purpose}
              </p>

              <div className="mt-4">
                <label
                  htmlFor="decision-notes"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Decision note <span className="text-rose-400">*</span>{" "}
                  (required · included in Ed25519 signature)
                </label>
                <textarea
                  id="decision-notes"
                  rows={3}
                  required
                  aria-required="true"
                  aria-invalid={Boolean(decisionErrors.decisionNotes)}
                  value={decisionNotes}
                  onChange={(e) => {
                    setDecisionNotes(e.target.value);
                    setDecisionErrors({});
                  }}
                  placeholder="Brief underwriting rationale..."
                  className={fieldInputClass(
                    Boolean(decisionErrors.decisionNotes),
                    "px-3.5 py-2.5"
                  )}
                />
                <FieldError message={decisionErrors.decisionNotes} />
              </div>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDecide("REJECTED")}
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDecide("APPROVED")}
                  className="rounded-xl bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                >
                  Approve &amp; sign
                </button>
              </div>
            </div>
          </div>
        )}

        {activeLoanProof && (
          <VerificationProofModal
            proof={activeLoanProof}
            onClose={() => setActiveLoanProof(null)}
          />
        )}
      </div>
    </PortalShell>
  );
}
