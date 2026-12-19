"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Database,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { FieldError, fieldInputClass } from "@/components/FieldError";
import {
  extractFieldErrors,
  loginSchema,
  registerSchema,
  type FieldErrors,
} from "@/lib/validation";

type Mode = "login" | "register";

export function LoginClient({
  initialAlert,
}: {
  initialAlert: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Sign-in fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Registration fields
  const [fullName, setFullName] = useState("");
  const [cnic, setCnic] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [bankAccount, setBankAccount] = useState("");

  function clearFieldError(name: string) {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Unable to sign in.");
        }
        return;
      }
      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = registerSchema.safeParse({
      fullName,
      email,
      password,
      cnic,
      monthlyIncome,
      bankAccount,
    });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Unable to create account.");
        }
        return;
      }
      router.push(data.redirectTo || "/customer");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#05070b] text-slate-100 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Showcase Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden border-r border-sky-500/15 bg-[#060910] p-12">
        <div
          className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-sky-400/12 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-400/10 text-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-100">
              SecureVault
            </p>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-sky-400">
              Micro-Finance Core
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl space-y-8">
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-medium text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
              Zero-Trust Internal Lending Gateway
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-white leading-tight">
              Cryptographically verifiable{" "}
              <span className="text-sky-400">micro-finance</span> operations.
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              Isolated workstation access for customers, loan officers,
              compliance auditors, and IT operations—backed by field-level PII
              encryption and tamper-evident decision proofs.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div className="rounded-2xl border border-slate-800/90 bg-[#0a101b]/90 p-4 space-y-1.5">
              <KeyRound className="h-4 w-4 text-sky-400" />
              <p className="text-xs font-semibold text-slate-100">
                Argon2id + TOTP MFA
              </p>
              <p className="text-[11px] text-slate-400">
                Memory-hard password hashing with mandatory 2FA for staff roles.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-[#0a101b]/90 p-4 space-y-1.5">
              <Database className="h-4 w-4 text-sky-400" />
              <p className="text-xs font-semibold text-slate-100">
                AES-256-GCM Vault
              </p>
              <p className="text-[11px] text-slate-400">
                Unique IV per record for CNIC, income, and payout accounts.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-[#0a101b]/90 p-4 space-y-1.5">
              <FileCheck2 className="h-4 w-4 text-sky-400" />
              <p className="text-xs font-semibold text-slate-100">
                Ed25519 Loan Proofs
              </p>
              <p className="text-[11px] text-slate-400">
                Every approval or rejection is asymmetrically signed at rest.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-[#0a101b]/90 p-4 space-y-1.5">
              <Lock className="h-4 w-4 text-sky-400" />
              <p className="text-xs font-semibold text-slate-100">
                SHA-256 Audit Chain
              </p>
              <p className="text-[11px] text-slate-400">
                Append-only hash-linked compliance trail with instant verify.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-slate-800/80 pt-5 text-xs text-slate-500 font-mono">
          <span>TLS 1.3 · STRICT RBAC</span>
          <span className="text-sky-300/80">INTERNAL LAN PORTAL</span>
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-400/10 text-sky-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-100">
                SecureVault
              </h1>
              <p className="text-xs text-sky-400">
                Micro-Finance Operations Portal
              </p>
            </div>
          </div>

          {initialAlert === "tampered" && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-950/30 p-4 text-sm text-rose-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div>
                <p className="font-semibold text-rose-300">
                  Session integrity check failed
                </p>
                <p className="mt-0.5 text-xs text-rose-300/80">
                  Your session cookie was modified and has been cleared. This
                  event was recorded in the security audit log.
                </p>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-sky-500/20 bg-[#0b111c] p-6 sm:p-8 shadow-[0_0_45px_rgba(0,0,0,0.75)]">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-slate-100">
                {mode === "login" ? "Sign in to workspace" : "Customer onboarding"}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {mode === "login"
                  ? "Enter your credentials to access your role portal."
                  : "Create an encrypted customer profile and apply for loans."}
              </p>
            </div>

            <div className="mb-6 flex border-b border-slate-800 text-sm">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 pb-2.5 text-center font-medium transition cursor-pointer border-b-2 ${
                  mode === "login"
                    ? "border-sky-400 text-sky-300"
                    : "border-transparent text-slate-500 hover:text-slate-200"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setFieldErrors({});
                }}
                className={`flex-1 pb-2.5 text-center font-medium transition cursor-pointer border-b-2 ${
                  mode === "register"
                    ? "border-sky-400 text-sky-300"
                    : "border-transparent text-slate-500 hover:text-slate-200"
                }`}
              >
                New customer
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                {error}
              </div>
            )}

            {mode === "login" ? (
              <form onSubmit={handleLogin} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    placeholder="name@securevault.com"
                    className={fieldInputClass(
                      Boolean(fieldErrors.email),
                      "px-3.5 py-2.5"
                    )}
                  />
                  <FieldError message={fieldErrors.email} />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError("password");
                    }}
                    placeholder="Enter your password"
                    className={fieldInputClass(
                      Boolean(fieldErrors.password),
                      "px-3.5 py-2.5"
                    )}
                  />
                  <FieldError message={fieldErrors.password} />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-sky-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50 cursor-pointer shadow-[0_0_20px_rgba(56,189,248,0.22)]"
                >
                  {loading ? "Authenticating..." : "Sign in"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} noValidate className="space-y-3.5">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFieldError("fullName");
                    }}
                    placeholder="e.g. Sara Ahmed"
                    className={fieldInputClass(
                      Boolean(fieldErrors.fullName),
                      "px-3.5 py-2"
                    )}
                  />
                  <FieldError message={fieldErrors.fullName} />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Email address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    placeholder="you@example.com"
                    className={fieldInputClass(
                      Boolean(fieldErrors.email),
                      "px-3.5 py-2"
                    )}
                  />
                  <FieldError message={fieldErrors.email} />
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Password (10+ characters)
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError("password");
                    }}
                    placeholder="Choose a strong password"
                    className={fieldInputClass(
                      Boolean(fieldErrors.password),
                      "px-3.5 py-2"
                    )}
                  />
                  <FieldError message={fieldErrors.password} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="reg-cnic"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      CNIC / National ID
                    </label>
                    <input
                      id="reg-cnic"
                      type="text"
                      value={cnic}
                      onChange={(e) => {
                        setCnic(e.target.value);
                        clearFieldError("cnic");
                      }}
                      placeholder="35202-1234567-1"
                      className={fieldInputClass(
                        Boolean(fieldErrors.cnic),
                        "px-3 py-2"
                      )}
                    />
                    <FieldError message={fieldErrors.cnic} />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-income"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Monthly income (PKR)
                    </label>
                    <input
                      id="reg-income"
                      type="number"
                      value={monthlyIncome}
                      onChange={(e) => {
                        setMonthlyIncome(e.target.value);
                        clearFieldError("monthlyIncome");
                      }}
                      placeholder="75000"
                      className={fieldInputClass(
                        Boolean(fieldErrors.monthlyIncome),
                        "px-3 py-2"
                      )}
                    />
                    <FieldError message={fieldErrors.monthlyIncome} />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-bank"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Bank account / IBAN
                  </label>
                  <input
                    id="reg-bank"
                    type="text"
                    value={bankAccount}
                    onChange={(e) => {
                      setBankAccount(e.target.value);
                      clearFieldError("bankAccount");
                    }}
                    placeholder="PK36SCBL0000001123456702"
                    className={fieldInputClass(
                      Boolean(fieldErrors.bankAccount),
                      "px-3.5 py-2 font-mono"
                    )}
                  />
                  <FieldError message={fieldErrors.bankAccount} />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-sky-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50 cursor-pointer shadow-[0_0_20px_rgba(56,189,248,0.22)]"
                >
                  {loading ? "Encrypting & creating..." : "Create customer account"}
                </button>
              </form>
            )}
          </div>

          <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-sky-400" />
            <span>Protected by Argon2id, AES-256-GCM &amp; HMAC sessions</span>
          </p>
        </div>
      </div>
    </div>
  );
}
