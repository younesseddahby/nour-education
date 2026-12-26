import type { ReactNode } from "react";

export const inputCls =
  "rounded-xl border border-teal-deep/25 px-3 py-2 text-sm w-full";
export const labelCls = "block text-xs font-semibold mb-1 text-ink/70";
export const btnCls =
  "rounded-full bg-teal-deep px-5 py-2 text-sm font-semibold text-white hover:bg-teal";
export const btnGhostCls =
  "rounded-full border border-teal-deep/30 px-4 py-1.5 text-sm font-medium hover:bg-teal-soft";
export const cardCls =
  "rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm";

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      {sub && <p className="mt-1 text-sm text-ink/70">{sub}</p>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
    </label>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-teal-deep/30 bg-white/60 px-5 py-8 text-center text-sm text-ink/60">
      {text}
    </p>
  );
}

export const pct = (v: number | null) =>
  v === null ? "—" : `${Math.round(v * 100)} %`;
