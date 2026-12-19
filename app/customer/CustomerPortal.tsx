"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  Plus,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/PortalShell";
import { StatusBadge } from "@/components/StatusBadge";
import { FieldError, fieldInputClass } from "@/components/FieldError";
import {
  createLoanSchema,
  extractFieldErrors,
  profileFormSchema,
  type FieldErrors,
} from "@/lib/validation";

interface CustomerLoan {
  id: string;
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

interface CustomerProfileData {
  id: string;
  userId: string;
  cnic: string;
  monthlyIncome: string;
  bankAccount: string;
  repaymentSummary: string;
  updatedAt: string;
}

type Tab = "loans" | "profile";

function formatPkr(amount: number | string) {
  const num = Number(amount);
  if (Number.isNaN(num)) return String(amount);
  return `PKR ${num.toLocaleString("en-PK")}`;
}

export function CustomerPortal({
  userId,
  userName,
  userEmail,
  roleLabel,
}: {
  userId: string;
  userName: string;
  userEmail: string;
  roleLabel: string;
}) {
  const [tab, setTab] = useState<Tab>("loans");
  const [loans, setLoans] = useState<CustomerLoan[]>([]);
  const [profile, setProfile] = useState<CustomerProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Loan application state
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [requestedAmount, setRequestedAmount] = useState("");
  const [termMonths, setTermMonths] = useState("12");
  const [purpose, setPurpose] = useState("");
  const [loanErrors, setLoanErrors] = useState<FieldErrors>({});
  const [applying, setApplying] = useState(false);
  const [loanToast, setLoanToast] = useState<string | null>(null);

  // Profile edit state
  const [cnic, setCnic] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [repaymentSummary, setRepaymentSummary] = useState("");
  const [profileErrors, setProfileErrors] = useState<FieldErrors>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileToast, setProfileToast] = useState<string | null>(null);

  function clearLoanError(field: string) {
    setLoanErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function clearProfileError(field: string) {
    setProfileErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  const loadData = useCallback(async () => {
    try {
      const [loansRes, profileRes] = await Promise.all([
        fetch("/api/loans"),
        fetch(`/api/customers/${userId}`),
      ]);

      if (!loansRes.ok || !profileRes.ok) {
        setError("Unable to load your account information.");
        return;
      }

      const loansJson = await loansRes.json();
      const profileJson = await profileRes.json();

      setError(null);
      setLoans(loansJson.loans ?? []);
      if (profileJson.customer) {
        const c = profileJson.customer as CustomerProfileData;
        setProfile(c);
        setCnic(c.cnic);
        setMonthlyIncome(c.monthlyIncome);
        setBankAccount(c.bankAccount);
        setRepaymentSummary(c.repaymentSummary);
      }
    } catch {
      setError("Network error while loading your portal.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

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

  async function handleApplyLoan(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoanToast(null);

    const parsed = createLoanSchema.safeParse({
      requestedAmount,
      termMonths,
      purpose,
    });
    if (!parsed.success) {
      setLoanErrors(extractFieldErrors(parsed.error));
      return;
    }

    setLoanErrors({});
    setApplying(true);
    try {
      const res = await fetch("/api/loans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setLoanErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Could not submit loan application.");
        }
        return;
      }
      setRequestedAmount("");
      setTermMonths("12");
      setPurpose("");
      setShowApplyForm(false);
      setLoanToast("Loan application submitted for review.");
      await loadData();
    } catch {
      setError("Network error submitting application.");
    } finally {
      setApplying(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setProfileToast(null);

    const parsed = profileFormSchema.safeParse({
      cnic,
      monthlyIncome,
      bankAccount,
      repaymentSummary,
    });
    if (!parsed.success) {
      setProfileErrors(extractFieldErrors(parsed.error));
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      const res = await fetch(`/api/customers/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setProfileErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Could not update profile.");
        }
        return;
      }
      setProfileToast("Financial profile re-encrypted and saved.");
      await loadData();
    } catch {
      setError("Network error updating profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  const firstName = userName.split(" ")[0];
  const approvedCount = loans.filter((l) => l.status === "APPROVED").length;
  const pendingCount = loans.filter((l) => l.status === "PENDING").length;

  const navItems: PortalNavItem[] = [
    {
      id: "loans",
      label: "My Loans",
      icon: <CreditCard className="h-4 w-4" />,
      badge: pendingCount,
    },
    {
      id: "profile",
      label: "Financial Profile",
      icon: <UserCheck className="h-4 w-4" />,
    },
  ];

  return (
    <PortalShell
      userName={userName}
      userEmail={userEmail}
      roleLabel={roleLabel}
      pageTitle={`Welcome back, ${firstName}`}
      pageSubtitle="Manage your micro-finance loans and AES-256-GCM encrypted personal details."
      navItems={navItems}
      activeNav={tab}
      onNavChange={(id) => setTab(id as Tab)}
      headerActions={
        tab === "loans" ? (
          <button
            type="button"
            onClick={() => setShowApplyForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-300 cursor-pointer shadow-[0_0_18px_rgba(56,189,248,0.2)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showApplyForm ? "Close form" : "Apply for a loan"}</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-10 text-center text-sm text-slate-500">
            Loading your encrypted account data...
          </div>
        ) : tab === "loans" ? (
          <div className="space-y-6">
            {/* Summary Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-sky-500/20 bg-[#0b111c] p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Total Applications
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-slate-100">
                    {loans.length}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-300">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Approved Loans
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-emerald-300">
                    {approvedCount}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-[#0b111c] p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    Pending Review
                  </p>
                  <p className="mt-1.5 text-2xl font-semibold text-sky-300">
                    {pendingCount}
                  </p>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/10 text-amber-300">
                  <Clock className="h-5 w-5" />
                </div>
              </div>
            </div>

            {loanToast && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{loanToast}</span>
              </div>
            )}

            {showApplyForm && (
              <form
                onSubmit={handleApplyLoan}
                noValidate
                className="rounded-2xl border border-sky-400/30 bg-[#0b111c] p-6 shadow-[0_0_30px_rgba(56,189,248,0.08)] space-y-5"
              >
                <div className="border-b border-slate-800/80 pb-3.5">
                  <h2 className="text-base font-semibold text-slate-100">
                    New Loan Application
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    A loan officer will review your request and issue a
                    digitally signed Ed25519 decision.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Requested amount (PKR)
                    </label>
                    <input
                      type="number"
                      step={1000}
                      value={requestedAmount}
                      onChange={(e) => {
                        setRequestedAmount(e.target.value);
                        clearLoanError("requestedAmount");
                      }}
                      placeholder="50000"
                      className={fieldInputClass(
                        Boolean(loanErrors.requestedAmount),
                        "px-3.5 py-2.5"
                      )}
                    />
                    <FieldError message={loanErrors.requestedAmount} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Repayment term (months)
                    </label>
                    <select
                      value={termMonths}
                      onChange={(e) => {
                        setTermMonths(e.target.value);
                        clearLoanError("termMonths");
                      }}
                      className={fieldInputClass(
                        Boolean(loanErrors.termMonths),
                        "px-3.5 py-2.5"
                      )}
                    >
                      <option value="6">6 months</option>
                      <option value="12">12 months</option>
                      <option value="18">18 months</option>
                      <option value="24">24 months</option>
                      <option value="36">36 months</option>
                    </select>
                    <FieldError message={loanErrors.termMonths} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Purpose of loan
                  </label>
                  <input
                    type="text"
                    value={purpose}
                    onChange={(e) => {
                      setPurpose(e.target.value);
                      clearLoanError("purpose");
                    }}
                    placeholder="e.g. Equipment upgrade or working capital"
                    className={fieldInputClass(
                      Boolean(loanErrors.purpose),
                      "px-3.5 py-2.5"
                    )}
                  />
                  <FieldError message={loanErrors.purpose} />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowApplyForm(false)}
                    className="rounded-xl border border-slate-800 bg-[#060a12] px-4 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applying}
                    className="rounded-xl bg-sky-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer"
                  >
                    {applying ? "Submitting..." : "Submit application"}
                  </button>
                </div>
              </form>
            )}

            {loans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0b111c] p-12 text-center">
                <p className="text-sm font-medium text-slate-200">
                  No loan applications yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Apply for a loan&rdquo; in the top bar to submit
                  your first request.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {loans.map((loan) => (
                  <div
                    key={loan.id}
                    className="rounded-2xl border border-slate-800/90 bg-[#0b111c] p-5 flex flex-col justify-between gap-4 transition hover:border-sky-500/30"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xl font-semibold tracking-tight text-sky-300">
                            {formatPkr(loan.requestedAmount)}
                          </span>
                          <span className="ml-2 text-xs font-mono text-slate-500">
                            / {loan.termMonths} mo
                          </span>
                        </div>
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
                              : "Pending review"}
                        </StatusBadge>
                      </div>

                      <p className="text-sm text-slate-300 leading-relaxed">
                        {loan.purpose}
                      </p>

                      {loan.decisionNotes && (
                        <div className="rounded-xl border border-slate-800 bg-[#060a12] px-3 py-2 text-xs text-slate-400">
                          <span className="text-slate-500">Officer note: </span>
                          {loan.decisionNotes}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                      <span className="text-slate-500">
                        Applied{" "}
                        {new Date(loan.createdAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      {loan.status !== "PENDING" && (
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            loan.signatureStatus === "VALID"
                              ? "text-emerald-300"
                              : "text-rose-400"
                          }`}
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {loan.signatureStatus === "VALID"
                            ? "Signed decision"
                            : "Signature invalid"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-sky-500/20 bg-[#0b111c] p-6 sm:p-7">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Personal &amp; Financial Profile
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Keep your identification and payout details up to date for
                  faster loan approvals.
                </p>
              </div>
              <StatusBadge variant="info">
                <Lock className="h-3 w-3" />
                AES-256-GCM Protected
              </StatusBadge>
            </div>

            {profileToast && (
              <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{profileToast}</span>
              </div>
            )}

            {profile && (
              <form onSubmit={handleSaveProfile} noValidate className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      CNIC / National ID
                    </label>
                    <input
                      type="text"
                      value={cnic}
                      onChange={(e) => {
                        setCnic(e.target.value);
                        clearProfileError("cnic");
                      }}
                      className={fieldInputClass(
                        Boolean(profileErrors.cnic),
                        "px-3.5 py-2.5 font-mono"
                      )}
                    />
                    <FieldError message={profileErrors.cnic} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Monthly income (PKR)
                    </label>
                    <input
                      type="number"
                      value={monthlyIncome}
                      onChange={(e) => {
                        setMonthlyIncome(e.target.value);
                        clearProfileError("monthlyIncome");
                      }}
                      className={fieldInputClass(
                        Boolean(profileErrors.monthlyIncome),
                        "px-3.5 py-2.5"
                      )}
                    />
                    <FieldError message={profileErrors.monthlyIncome} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Bank account / IBAN
                  </label>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={(e) => {
                      setBankAccount(e.target.value);
                      clearProfileError("bankAccount");
                    }}
                    className={fieldInputClass(
                      Boolean(profileErrors.bankAccount),
                      "px-3.5 py-2.5 font-mono"
                    )}
                  />
                  <FieldError message={profileErrors.bankAccount} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Repayment history / notes
                  </label>
                  <input
                    type="text"
                    value={repaymentSummary}
                    onChange={(e) => {
                      setRepaymentSummary(e.target.value);
                      clearProfileError("repaymentSummary");
                    }}
                    className={fieldInputClass(
                      Boolean(profileErrors.repaymentSummary),
                      "px-3.5 py-2.5"
                    )}
                  />
                  <FieldError message={profileErrors.repaymentSummary} />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-800/80">
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="h-3.5 w-3.5 text-sky-400" />
                    <span>
                      Encrypted at rest with AES-256-GCM (fresh IV per save)
                    </span>
                  </p>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-300 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
                  >
                    {savingProfile ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
