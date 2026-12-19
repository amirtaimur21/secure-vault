"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { FieldError, fieldInputClass } from "@/components/FieldError";
import {
  extractFieldErrors,
  mfaVerifySchema,
  type FieldErrors,
} from "@/lib/validation";

interface MfaClientProps {
  userName: string;
  userEmail: string;
  roleLabel: string;
  alreadyConfigured: boolean;
}

export function MfaClient({
  userName,
  userEmail,
  roleLabel,
  alreadyConfigured,
}: MfaClientProps) {
  const router = useRouter();
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [showManualKey, setShowManualKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [setupLoading, setSetupLoading] = useState(!alreadyConfigured);

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    if (alreadyConfigured) return;

    let cancelled = false;
    async function initSetup() {
      try {
        const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.message ?? "Unable to generate authenticator QR code.");
          return;
        }
        setQrCodeDataUrl(data.qrCodeDataUrl);
        setManualKey(data.manualKey);
      } catch {
        if (!cancelled) {
          setError("Could not reach the server to set up MFA.");
        }
      } finally {
        if (!cancelled) setSetupLoading(false);
      }
    }

    initSetup();
    return () => {
      cancelled = true;
    };
  }, [alreadyConfigured]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = mfaVerifySchema.safeParse({ code });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        } else {
          setError(data.message ?? "Invalid 6-digit code.");
        }
        return;
      }
      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error while verifying code.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleCopyKey() {
    if (!manualKey) return;
    await navigator.clipboard.writeText(manualKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center bg-[#05070b] px-4 py-10 overflow-hidden">
      <div
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-sky-400/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/35 bg-sky-400/10 text-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
            <Smartphone className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            {alreadyConfigured
              ? "Two-step verification"
              : "Set up authenticator app"}
          </h1>
          <p className="text-xs font-medium uppercase tracking-widest text-sky-400">
            {userName} · {roleLabel}
          </p>
        </div>

        <div className="rounded-2xl border border-sky-500/20 bg-[#0b111c] p-6 sm:p-7 shadow-[0_0_45px_rgba(0,0,0,0.75)]">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          )}

          {!alreadyConfigured && (
            <div className="mb-6 text-center">
              <p className="text-xs leading-relaxed text-slate-400 mb-4">
                Scan this QR code with Google Authenticator, Aegis, or Authy,
                then enter the 6-digit code below.
              </p>

              {setupLoading ? (
                <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-xl border border-slate-800 bg-[#060a12] text-xs text-slate-500">
                  Generating QR code...
                </div>
              ) : qrCodeDataUrl ? (
                <div className="inline-block rounded-2xl border-2 border-sky-400/40 bg-white p-3 shadow-[0_0_25px_rgba(56,189,248,0.16)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCodeDataUrl}
                    alt={`TOTP QR code for ${userEmail}`}
                    className="h-48 w-48"
                  />
                </div>
              ) : null}

              {manualKey && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => setShowManualKey((v) => !v)}
                    className="text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-4 cursor-pointer"
                  >
                    {showManualKey
                      ? "Hide setup key"
                      : "Can't scan? Enter setup key manually"}
                  </button>

                  {showManualKey && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#060a12] px-3 py-2.5">
                      <code className="text-xs font-mono text-sky-200 break-all">
                        {manualKey}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyKey}
                        className="shrink-0 rounded-lg border border-slate-800 bg-[#0b111c] p-1.5 text-slate-400 hover:border-sky-400/40 hover:text-sky-300 cursor-pointer"
                        title="Copy setup key"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {alreadyConfigured && (
            <p className="mb-5 text-xs leading-relaxed text-slate-400 text-center">
              Enter the 6-digit code from your authenticator app to authorize
              your 8-hour shift session.
            </p>
          )}

          <form onSubmit={handleVerify} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="totp-code"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                6-digit verification code
              </label>
              <input
                id="totp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setFieldErrors({});
                }}
                placeholder="000000"
                className={fieldInputClass(
                  Boolean(fieldErrors.code),
                  "px-4 py-3 text-center font-mono text-xl tracking-[0.4em] text-sky-300 placeholder:text-slate-700"
                )}
              />
              <FieldError message={fieldErrors.code} />
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-300 disabled:opacity-50 cursor-pointer shadow-[0_0_20px_rgba(56,189,248,0.22)]"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{verifying ? "Verifying..." : "Verify & continue"}</span>
            </button>
          </form>

          <div className="mt-5 border-t border-slate-800/80 pt-4 text-center">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-sky-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out and use another account</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
