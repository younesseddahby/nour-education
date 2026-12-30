import Link from "next/link";
import type { ReactNode } from "react";
import { AppNav, type NavGroup } from "@/components/AppNav";
import { Avatar, Icon, Pill } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, centre } = await requireUser();
  const isAdmin = user.role === "admin";

  // Badge « nouvelles demandes » (admin uniquement).
  let newLeads = 0;
  if (isAdmin) {
    const data = await getRepo().getCentreData(centre.id).catch(() => null);
    newLeads = data?.leads.filter((l) => l.status === "nouveau").length ?? 0;
  }

  const groups: NavGroup[] = [
    {
      label: "Vue d'ensemble",
      items: [
        { href: "/app", label: "Tableau de bord", icon: "dashboard" },
        ...(isAdmin
          ? [{ href: "/app/demandes", label: "Demandes", icon: "inbox" as const, badge: newLeads }]
          : []),
      ],
    },
    {
      label: "Gestion",
      items: [
        { href: "/app/etudiants", label: "Étudiants", icon: "students" },
        { href: "/app/enseignants", label: "Enseignants", icon: "teacher" },
        { href: "/app/groupes", label: "Groupes", icon: "groups" },
        { href: "/app/emploi-du-temps", label: "Emploi du temps", icon: "calendar" },
        { href: "/app/presence", label: "Présence", icon: "clipboard" },
      ],
    },
    ...(isAdmin
      ? [{
          label: "Finances",
          items: [{ href: "/app/paiements", label: "Paiements", icon: "wallet" as const }],
        }]
      : []),
    {
      label: "Centre",
      items: [
        ...(isAdmin
          ? [{ href: "/app/equipe", label: "Équipe & rôles", icon: "team" as const }]
          : []),
        { href: "/app/parametres", label: "Paramètres", icon: "settings" },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="card min-w-0 max-w-full rounded-3xl p-4 lg:sticky lg:top-24">
        {/* Identité du centre */}
        <div className="flex items-start gap-3 border-b border-line pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-royal text-base font-black text-white"
            aria-hidden="true">
            {centre.name.trim().slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold leading-snug tracking-tight text-ink">
              {centre.name}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {centre.city ? `${centre.city} · ` : ""}/centre/{centre.slug}
            </p>
            <p className="mt-2 flex flex-wrap gap-1.5">
              <Pill tone={isAdmin ? "royal" : "violet"}>
                {isAdmin ? "Admin du centre" : "Enseignant"}
              </Pill>
              {centre.isDemo && <Pill tone="amber">Données fictives</Pill>}
            </p>
          </div>
        </div>

        <div className="pt-4">
          <AppNav groups={groups} />
        </div>

        <div className="mt-5 hidden border-t border-line pt-4 lg:block">
          <div className="flex items-center gap-2.5 px-1">
            <Avatar name={user.name} tone={isAdmin ? "royal" : "violet"} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          </div>
          <Link href={`/centre/${centre.slug}`}
            className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-line-strong bg-white px-4 py-2 text-sm font-medium text-ink transition hover:border-royal hover:bg-royal-soft hover:text-royal-deep">
            <Icon name="globe" className="h-4 w-4" />
            Voir ma vitrine publique
          </Link>
        </div>
      </aside>

      <div className="min-w-0">{children}</div>
    </div>
  );
}
