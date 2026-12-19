"use client";

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs text-rose-400">{message}</p>;
}

export function fieldInputClass(hasError: boolean, extra = ""): string {
  const base =
    "w-full rounded-xl border bg-[#060a12] text-sm text-slate-100 placeholder:text-slate-600 transition focus:outline-none focus:ring-2";
  const border = hasError
    ? "border-rose-500/50 focus:border-rose-400 focus:ring-rose-500/20"
    : "border-slate-800 focus:border-sky-400 focus:ring-sky-400/20";
  return `${base} ${border} ${extra}`.trim();
}
