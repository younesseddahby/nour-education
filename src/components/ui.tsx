import Link from "next/link";
import React, { type ReactNode } from "react";

/**
 * Primitives UI « royal white » : surfaces blanches, filets fins, boutons
 * noirs, bleu royal en accent, couleurs pleines porteuses de sens
 * (statuts / catégories / modules). Aucune ombre, aucun dégradé, aucun emoji.
 */

/* ---------- Classes partagées ---------- */
export const inputCls =
  "w-full rounded-xl border border-line-strong bg-white px-3 py-2 text-sm text-ink placeholder:text-muted/70";
export const labelCls = "mb-1 block text-xs font-semibold tracking-wide text-ink-soft";
/** Bouton principal : noir plein. */
export const btnCls =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50";
/** Bouton accent : bleu royal (à utiliser avec parcimonie). */
export const btnRoyalCls =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-royal-deep disabled:cursor-not-allowed disabled:opacity-50";
/** Bouton secondaire : blanc, filet fin. */
export const btnGhostCls =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-4 py-2 text-sm font-medium text-ink transition hover:border-ink/40 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50";
export const cardCls = "card rounded-2xl p-5";
export const tableWrapCls = "card overflow-hidden rounded-2xl";
export const thCls =
  "px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted";
export const tdCls = "px-4 py-3 align-top";
export const linkCls = "font-semibold text-royal hover:text-royal-deep hover:underline";

/* ---------- Icônes SVG (aucun emoji) ---------- */
const PATHS: Record<string, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="5" rx="2" /><rect x="13" y="10" width="8" height="11" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /></>,
  inbox: <><path d="M3 13h5l2 3h4l2-3h5" /><path d="M5 5h14l2 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z" /></>,
  students: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><circle cx="17.5" cy="9" r="2.8" /><path d="M16 15.2c2.6.3 4.7 1.9 5.4 4.8" /></>,
  teacher: <><path d="M12 3 2 8l10 5 10-5z" /><path d="M6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5" /><path d="M22 8v6" /></>,
  groups: <><circle cx="7" cy="7" r="3" /><circle cx="17" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><circle cx="17" cy="17" r="3" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  check: <><path d="M4 12.5 9.5 18 20 6.5" /></>,
  x: <><path d="m6 6 12 12M18 6 6 18" /></>,
  clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4a3 3 0 0 1 6 0" /><path d="m9 14 2 2 4-4" /></>,
  wallet: <><path d="M3 7a2 2 0 0 1 2-2h13v3" /><path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z" /><circle cx="16.5" cy="14" r="1.3" fill="currentColor" stroke="none" /></>,
  team: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2" /><path d="M18.5 4.5 21 7l-2.5 2.5" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>,
  alert: <><path d="M12 3 2.5 20h19z" /><path d="M12 10v4M12 17.2v.3" /></>,
  phone: <><path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></>,
  chat: <><path d="M21 12a9 9 0 1 1-4-7.5L21 3l-1.2 3.8A8.96 8.96 0 0 1 21 12z" /><path d="M8.5 10.5c.5 2.5 2.5 4.5 5 5l1.5-1.5 3 1v2.5c-5.5.5-11-3.5-11.5-9.5L9 6.5l1 3z" /></>,
  download: <><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5" /><path d="M4 19h16" /></>,
  printer: <><path d="M7 8V3h10v5" /><rect x="3" y="8" width="18" height="8" rx="2" /><path d="M7 13h10v8H7z" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  pin: <><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.8" /></>,
  shield: <><path d="M12 3 5 5.5v5c0 4.5 3 8.4 7 10 4-1.6 7-5.5 7-10v-5z" /><path d="m9 11.5 2 2 4-4" /></>,
  spark: <><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /></>,
  arrow: <><path d="M4 12h15m0 0-6-6m6 6-6 6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></>,
  key: <><circle cx="8" cy="15" r="4.5" /><path d="m11.2 11.8 8.3-8.3M17 6l3 3M14.5 8.5l2.5 2.5" /></>,
  receipt: <><path d="M6 2h12v20l-2-1.5L14 22l-2-1.5L10 22l-2-1.5L6 22z" /><path d="M9 7h6M9 11h6M9 15h4" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></>,
  home: <><path d="m3 11 9-8 9 8" /><path d="M5 9.5V21h14V9.5" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" /></>,
  settings: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  building: <><rect x="5" y="3" width="14" height="18" rx="1" /><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3" /></>,
  send: <><path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /></>,
  filter: <><path d="M3 5h18l-7 8v5l-4 2v-7z" /></>,
  star: <><path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1L3.2 9.4l6.1-.8z" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /></>,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

/* ---------- Tons : couleur = sens (statut, catégorie, module) ---------- */
export type Tone =
  | "royal" | "emerald" | "amber" | "rose" | "violet" | "aqua" | "neutral" | "ink";

const TONES: Record<Tone, string> = {
  royal: "bg-royal-soft text-royal-deep",
  emerald: "bg-emerald-soft text-emerald-deep",
  amber: "bg-warn-soft text-warn",
  rose: "bg-rose-soft text-rose-deep",
  violet: "bg-violet-soft text-violet-deep",
  aqua: "bg-aqua-soft text-aqua-deep",
  neutral: "bg-paper-deep text-ink-soft",
  ink: "bg-ink text-white",
};
const TONE_SQUARE: Record<Tone, string> = {
  royal: "bg-royal-soft text-royal",
  emerald: "bg-emerald-soft text-emerald",
  amber: "bg-warn-soft text-warn",
  rose: "bg-rose-soft text-rose",
  violet: "bg-violet-soft text-violet",
  aqua: "bg-aqua-soft text-aqua",
  neutral: "bg-paper-deep text-ink-soft",
  ink: "bg-ink text-white",
};
const TONE_SOLID: Record<Tone, string> = {
  royal: "bg-royal text-white",
  emerald: "bg-emerald text-white",
  amber: "bg-warn text-white",
  rose: "bg-rose text-white",
  violet: "bg-violet text-white",
  aqua: "bg-aqua text-white",
  neutral: "bg-ink-soft text-white",
  ink: "bg-ink text-white",
};
const TONE_BAR: Record<Tone, string> = {
  royal: "bg-royal", emerald: "bg-emerald", amber: "bg-warn",
  rose: "bg-rose", violet: "bg-violet", aqua: "bg-aqua",
  neutral: "bg-ink-soft", ink: "bg-ink",
};

/** Ton stable pour une catégorie (matière, groupe…) : même libellé, même couleur. */
const CATEGORY_TONES: Tone[] = ["royal", "violet", "aqua", "emerald", "amber", "rose"];
export function toneFor(label: string): Tone {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  return CATEGORY_TONES[h % CATEGORY_TONES.length];
}

/* ---------- Blocs ---------- */
export function PageTitle({ title, sub, action }: {
  title: string; sub?: string; action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[1.7rem] font-bold leading-tight tracking-tight text-ink">
          {title}
        </h1>
        {sub && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{sub}</p>}
      </div>
      {action && <div className="no-print flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function Field({ label, children, hint }: {
  label: string; children: ReactNode; hint?: string;
}) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Empty({ text, icon = "inbox", action }: {
  text: string; icon?: IconName; action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white px-5 py-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-paper-deep text-ink-soft">
        <Icon name={icon} />
      </span>
      <p className="mx-auto mt-3 max-w-md text-sm text-muted">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function KpiCard({ icon, tone, label, value, hint }: {
  icon: IconName; tone: Tone; label: string; value: string; hint?: string;
}) {
  return (
    <li className="card rounded-2xl p-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONE_SQUARE[tone]}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{label}</p>
          <p className="mt-0.5 break-words text-[1.35rem] font-bold leading-tight tracking-tight text-ink">
            {value}
          </p>
          {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
        </div>
      </div>
    </li>
  );
}

export function Avatar({ name, tone }: { name: string; tone?: Tone }) {
  const initials = name.trim().split(/\s+/).slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <span aria-hidden="true"
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${TONE_SQUARE[tone ?? toneFor(name)]}`}>
      {initials}
    </span>
  );
}

export function SectionTitle({ icon, tone = "royal", children, sub }: {
  icon?: IconName; tone?: Tone; children: ReactNode; sub?: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-ink">
        {icon && (
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONE_SQUARE[tone]}`}>
            <Icon name={icon} className="h-4 w-4" />
          </span>
        )}
        {children}
      </h2>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

/** Barre de capacité : la couleur dit l'état de remplissage. */
export function CapacityBar({ enrolled, capacity, label, hideCounts }: {
  enrolled: number; capacity: number; label?: string; hideCounts?: boolean;
}) {
  const rate = capacity > 0 ? enrolled / capacity : 0;
  const tone: Tone =
    enrolled >= capacity ? "rose" : rate >= 0.85 ? "royal" : rate >= 0.4 ? "emerald" : "amber";
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-paper-deep" role="img"
        aria-label={label ?? `${enrolled} inscrits sur ${capacity} places`}>
        <div className={`h-full rounded-full ${TONE_BAR[tone]}`}
          style={{ width: `${Math.min(100, Math.round(rate * 100))}%` }} />
      </div>
      <p className="mt-1.5 flex items-center justify-between text-xs text-muted">
        {hideCounts ? (
          <span className="font-semibold text-ink-soft">
            {label ?? (enrolled >= capacity ? "Complet" : "Places disponibles")}
          </span>
        ) : (
          <>
            <span>{enrolled}/{capacity} places</span>
            <span className="font-semibold text-ink-soft">
              {enrolled >= capacity ? "Complet" : `${capacity - enrolled} place(s) libre(s)`}
            </span>
          </>
        )}
      </p>
    </div>
  );
}

/** Chip de filtre (lien) pour les barres d'outils de tableaux. */
export function FilterChip({ href, active, children }: {
  href: string; active: boolean; children: ReactNode;
}) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
        active
          ? "bg-ink text-white"
          : "border border-line-strong bg-white text-ink-soft hover:border-ink/40 hover:text-ink"}`}>
      {children}
    </Link>
  );
}

/** Bascule de langue FR / عربي (liens, conserve le chemin fourni). */
export function LangToggle({ frHref, arHref, lang }: {
  frHref: string; arHref: string; lang: "fr" | "ar";
}) {
  const base = "rounded-full px-3 py-1 text-[13px] font-semibold transition";
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-white p-1"
      role="group" aria-label="Langue / اللغة">
      <Link href={frHref} aria-current={lang === "fr" ? "true" : undefined}
        className={`${base} ${lang === "fr" ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}>
        FR
      </Link>
      <Link href={arHref} aria-current={lang === "ar" ? "true" : undefined}
        className={`${base} ${lang === "ar" ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}>
        عربي
      </Link>
    </div>
  );
}

export { TONE_SOLID };

/* ---------- Formatage ---------- */
export const pct = (v: number | null) =>
  v === null ? "—" : `${Math.round(v * 100)} %`;

export const fmtDH = (n: number) =>
  `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DH`;

export const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
};
