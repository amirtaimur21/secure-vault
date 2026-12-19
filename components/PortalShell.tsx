"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Lock, LogOut, Menu, ShieldCheck, X } from "lucide-react";

export interface PortalNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface PortalShellProps {
  userName: string;
  userEmail: string;
  roleLabel: string;
  pageTitle?: string;
  pageSubtitle?: string;
  navItems?: PortalNavItem[];
  activeNav?: string;
  onNavChange?: (id: string) => void;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function PortalShell({
  userName,
  userEmail,
  roleLabel,
  pageTitle,
  pageSubtitle,
  navItems,
  activeNav,
  onNavChange,
  headerActions,
  children,
}: PortalShellProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen flex bg-[#05070b] text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col border-r border-sky-500/15 bg-[#070b12]">
        <div className="flex h-16 items-center gap-3 border-b border-slate-800/80 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-400/10 text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight text-slate-100">
              SecureVault
            </p>
            <p className="text-[11px] font-medium uppercase tracking-widest text-sky-400 truncate">
              {roleLabel}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
          {navItems && navItems.length > 0 && (
            <nav className="space-y-1">
              <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Workspace
              </p>
              {navItems.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavChange?.(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                      isActive
                        ? "bg-sky-400/12 text-sky-300 border border-sky-400/30 shadow-[inset_3px_0_0_0_#38bdf8]"
                        : "text-slate-400 border border-transparent hover:bg-slate-900/80 hover:text-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={isActive ? "text-sky-300" : "text-slate-500"}
                      >
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="rounded-xl border border-sky-500/15 bg-[#0a101b] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              <Lock className="h-3.5 w-3.5" />
              <span>Security Posture</span>
            </div>
            <div className="space-y-1 text-[11px] text-slate-400 font-mono">
              <p className="flex items-center justify-between">
                <span>At Rest</span>
                <span className="text-sky-200">AES-256-GCM</span>
              </p>
              <p className="flex items-center justify-between">
                <span>Integrity</span>
                <span className="text-sky-200">Ed25519</span>
              </p>
              <p className="flex items-center justify-between">
                <span>Session</span>
                <span className="text-emerald-300">HMAC-SHA256</span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800/80 p-4 space-y-3 bg-[#060910]">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-100 truncate">
              {userName}
            </p>
            <p className="text-xs text-slate-500 truncate">{userEmail}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0c1320] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-sky-400/40 hover:text-sky-300 disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{signingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-sky-500/15 bg-[#070b12]/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden rounded-lg border border-slate-800 bg-[#0b111c] p-2 text-sky-300 hover:border-sky-400/40 cursor-pointer"
                aria-label="Toggle navigation"
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>

              <div className="flex items-center gap-2.5 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-400/10 text-sky-300">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span className="text-sm font-semibold text-slate-100">
                  SecureVault
                </span>
              </div>

              {pageTitle && (
                <div className="hidden lg:block min-w-0">
                  <h1 className="text-base font-semibold tracking-tight text-slate-100 truncate">
                    {pageTitle}
                  </h1>
                  {pageSubtitle && (
                    <p className="text-xs text-slate-400 truncate">
                      {pageSubtitle}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {headerActions}
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b111c] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-400/40 hover:text-sky-300 disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {signingOut ? "Signing out..." : "Sign out"}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer Nav */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-slate-800/80 bg-[#070b12] px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-800/70">
                <div>
                  <p className="font-medium text-slate-200">{userName}</p>
                  <p className="text-slate-500">{userEmail}</p>
                </div>
                <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                  {roleLabel}
                </span>
              </div>
              {navItems && navItems.length > 0 && (
                <div className="grid grid-cols-1 gap-1 pt-1">
                  {navItems.map((item) => {
                    const isActive = activeNav === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onNavChange?.(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium cursor-pointer ${
                          isActive
                            ? "bg-sky-400/15 text-sky-300 border border-sky-400/30"
                            : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {typeof item.badge === "number" && item.badge > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </header>

        {/* Mobile Page Title Banner */}
        {pageTitle && (
          <div className="lg:hidden border-b border-slate-800/60 bg-[#060910] px-4 py-3.5 sm:px-6">
            <h1 className="text-lg font-semibold tracking-tight text-slate-100">
              {pageTitle}
            </h1>
            {pageSubtitle && (
              <p className="mt-0.5 text-xs text-slate-400">{pageSubtitle}</p>
            )}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
