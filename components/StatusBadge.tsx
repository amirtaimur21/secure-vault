import type { ReactNode } from "react";

type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "info";

const STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-slate-900/90 text-slate-300 border-slate-700/80",
  success: "bg-emerald-500/10 text-emerald-300 border-emerald-400/30",
  warning: "bg-amber-500/10 text-amber-300 border-amber-400/30",
  danger: "bg-rose-500/10 text-rose-300 border-rose-400/35",
  info: "bg-sky-400/10 text-sky-300 border-sky-400/35",
};

export function StatusBadge({
  variant = "neutral",
  children,
}: {
  variant?: BadgeVariant;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${STYLES[variant]}`}
    >
      {children}
    </span>
  );
}
