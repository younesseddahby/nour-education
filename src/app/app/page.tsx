import Link from "next/link";
import { FillChart, PaymentsChart } from "@/components/Charts";
import { cardCls, pct } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { alerts, dashboard } from "@/lib/domain/kalima";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const today = todayIso();
  const dash = dashboard(data, today);
  const centreAlerts = alerts(data, today);
  const isAdmin = user.role === "admin";

  const stats: [string, string][] = [
    ["Étudiants", String(dash.nbStudents)],
    ["Enseignants", String(dash.nbTeachers)],
    ["Groupes", String(dash.nbGroups)],
    ["Remplissage global", `${pct(dash.globalFillRate)} (${dash.nbStudents}/${dash.totalPlaces})`],
    ["Assiduité", pct(dash.attendanceRate)],
    ["Nouvelles demandes", String(dash.nbNewLeads)],
    ...(isAdmin
      ? [["Recouvrement", pct(dash.payments.recoveryRate)] as [string, string],
         ["Paiements en retard", String(dash.payments.nbOverdue)] as [string, string]]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Tableau de bord</h1>
        <p className="mt-1 text-sm text-ink/70">
          Tous les chiffres sont calculés depuis les données de votre centre
          {centre.isDemo ? " (fictives, démonstration)" : ""}.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <li key={label} className={cardCls}>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/55">{label}</p>
            <p className="font-display mt-1 text-3xl font-bold text-teal-deep">{value}</p>
          </li>
        ))}
      </ul>

      {isAdmin && dash.nbNewLeads > 0 && (
        <p className="rounded-2xl bg-saffron-soft px-5 py-4 font-medium" role="status">
          {dash.nbNewLeads} nouvelle(s) demande(s) depuis la vitrine
          (test de niveau / réservation).{" "}
          <Link href="/app/demandes" className="font-bold text-teal-deep underline">
            Les traiter →
          </Link>
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={cardCls} aria-label="Remplissage des groupes">
          <h2 className="font-display text-xl font-bold">Remplissage des groupes</h2>
          <FillChart data={data.groups.map((g) => ({
            name: g.name,
            inscrits: data.students.filter((s) => s.groupId === g.id).length,
            capacite: g.capacity,
          }))} />
        </section>
        {isAdmin && (
          <section className={cardCls} aria-label="Paiements suivis">
            <h2 className="font-display text-xl font-bold">Paiements suivis (montants saisis)</h2>
            <PaymentsChart data={[
              { name: "Payé", value: dash.payments.paid },
              { name: "En attente", value: dash.payments.pending },
              { name: "En retard", value: dash.payments.overdue },
            ]} />
          </section>
        )}
      </div>

      <section className={cardCls} aria-label="Alertes">
        <h2 className="font-display text-xl font-bold">
          Alertes calculées ({centreAlerts.length})
        </h2>
        {centreAlerts.length === 0 ? (
          <p className="mt-2 text-sm text-ink/65">
            Rien à signaler : groupes, présence, échéances et emploi du temps sont sains.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {centreAlerts.slice(0, 30).map((a, i) => (
              <li key={i} className={`rounded-xl px-4 py-2.5 text-sm ${
                a.severity === "urgent" ? "bg-red-50 text-red-900"
                : a.severity === "attention" ? "bg-saffron-soft"
                : "bg-teal-soft"}`}>
                <strong className="uppercase text-xs mr-2">{a.severity}</strong>
                {a.message}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
