import { ShieldCheck } from "lucide-react";

export function PageLoader({ label = "Loading SecureVault..." }: { label?: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#05070b] px-4">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-400/10 text-sky-300 shadow-[0_0_25px_rgba(56,189,248,0.18)]">
          <ShieldCheck className="h-5 w-5 animate-pulse" />
        </div>
        <span className="text-xs font-medium tracking-wider uppercase text-sky-200/70">
          {label}
        </span>
      </div>
    </div>
  );
}
