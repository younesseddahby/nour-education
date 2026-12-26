import Link from "next/link";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const NAV: [string, string, boolean][] = [
  ["/app", "Tableau de bord", false],
  ["/app/demandes", "Demandes", true],
  ["/app/etudiants", "Étudiants", false],
  ["/app/enseignants", "Enseignants", false],
  ["/app/groupes", "Groupes", false],
  ["/app/emploi-du-temps", "Emploi du temps", false],
  ["/app/presence", "Présence", false],
  ["/app/paiements", "Paiements", true],
  ["/app/equipe", "Équipe & rôles", true],
];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, centre } = await requireUser();
  const isAdmin = user.role === "admin";
  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-6 self-start">
        <div className="zellige rounded-3xl p-5 text-white">
          <p className="font-display text-lg font-bold leading-snug">{centre.name}</p>
          <p className="mt-1 text-xs text-white/80">
            {user.name} · {isAdmin ? "admin du centre" : "enseignant"}
          </p>
          {centre.isDemo && (
            <p className="mt-2 rounded-full bg-saffron px-2.5 py-0.5 text-center text-xs font-bold text-ink">
              Données fictives de démonstration
            </p>
          )}
          <Link href={`/centre/${centre.slug}`}
            className="mt-3 block text-sm font-semibold text-saffron hover:underline">
            Voir ma vitrine publique →
          </Link>
        </div>
        <nav className="mt-4 flex flex-wrap gap-1.5 lg:flex-col" aria-label="Back-office">
          {NAV.filter(([, , adminOnly]) => isAdmin || !adminOnly).map(([href, label]) => (
            <Link key={href} href={href}
              className="rounded-full px-4 py-2 text-sm font-medium hover:bg-teal-soft lg:rounded-xl">
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
