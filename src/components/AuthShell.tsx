import type { ReactNode } from "react";
import { Icon, type IconName } from "./ui";

/**
 * Gabarit des pages d'authentification : formulaire à gauche, panneau
 * bleu royal plein à droite (masqué sur mobile, remplacé par un bandeau).
 */
export function AuthShell({ title, sub, points, children, footer }: {
  title: string;
  sub: string;
  points: { icon: IconName; text: string }[];
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-line bg-white lg:grid-cols-[1.15fr_1fr]">
      <div className="p-6 sm:p-10">
        <h1 className="text-[1.7rem] font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{sub}</p>
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 border-t border-line pt-5 text-sm">{footer}</div>}
      </div>
      <aside className="hidden bg-royal p-10 text-white lg:block" aria-label="Présentation">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-lg font-black text-royal">
          N
        </span>
        <p className="mt-6 text-2xl font-bold leading-snug tracking-tight">
          Votre centre, organisé en un seul endroit.
        </p>
        <ul className="mt-8 space-y-4 text-sm leading-relaxed text-white/90">
          {points.map((p) => (
            <li key={p.text} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Icon name={p.icon} className="h-4 w-4" />
              </span>
              {p.text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
