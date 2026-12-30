import Link from "next/link";
import { FillChart, PaymentsChart } from "@/components/Charts";
import {
  btnCls, cardCls, fmtDH, Icon, KpiCard, PageTitle, pct, Pill,
  SectionTitle, type Tone,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { alertsForRole, dashboardForRole } from "@/lib/domain/kalima";
import type { Payment } from "@/lib/domain/types";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const SEVERITY: Record<string, { tone: Tone; label: string; icon: "alert" | "clock" | "spark" }> = {
  urgent: { tone: "rose", label: "Urgent", icon: "alert" },
  attention: { tone: "amber", label: "Attention", icon: "clock" },
  info: { tone: "royal", label: "Info", icon: "spark" },
};

export default async function DashboardPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const today = todayIso();
  const dash = dashboardForRole(data, today, user.role);
  // Alertes filtrées par rôle : un enseignant ne voit pas les paiements.
  const centreAlerts = alertsForRole(data, today, user.role);
  const isAdmin = user.role === "admin";

  const amountPaidOf = (p: Payment) =>
    (p as Payment & { amountPaid?: number }).amountPaid
    ?? (p.paidOn ? p.amount : 0);
  const collected = data.payments.reduce((n, p) => n + amountPaidOf(p), 0);
  const partialCount = data.payments.filter(
    (p) => !p.paidOn && amountPaidOf(p) > 0,
  ).length;

  return (
    <div className="space-y-6">
      <PageTitle
        title={`Bonjour ${user.name.split(" ")[0]}`}
        sub={`Tableau de bord de ${centre.name} — tous les chiffres sont calculés depuis les données de votre centre${centre.isDemo ? " (fictives, démonstration)" : ""}.`}
        action={isAdmin ? (
          <Link href={`/centre/${centre.slug}`} className={btnCls}>
            <Icon name="globe" className="h-4 w-4" /> Ma vitrine
          </Link>
        ) : undefined}
      />

      {isAdmin && dash.nbNewLeads > 0 && (
        <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-royal p-6 text-white"
          role="status" aria-label="Nouvelles demandes">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <Icon name="inbox" className="h-6 w-6" />
          </span>
          <div className="min-w-56 flex-1">
            <p className="text-lg font-bold tracking-tight">
              {dash.nbNewLeads} nouvelle{dash.nbNewLeads > 1 ? "s" : ""} demande{dash.nbNewLeads > 1 ? "s" : ""} depuis la vitrine
            </p>
            <p className="text-sm text-white/85">
              Tests de niveau, réservations et inscriptions en attente de
              premier contact — relance WhatsApp préparée pour chacune.
            </p>
          </div>
          <Link href="/app/demandes"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-royal-deep transition hover:bg-royal-soft">
            Les traiter <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </section>
      )}

      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon="students" tone="royal" label="Étudiants"
          value={String(dash.nbStudents)}
          hint={`${dash.totalPlaces} places au total`} />
        <KpiCard icon="teacher" tone="violet" label="Enseignants"
          value={String(dash.nbTeachers)} />
        <KpiCard icon="groups" tone="aqua" label="Groupes"
          value={String(dash.nbGroups)}
          hint={`Remplissage ${pct(dash.globalFillRate)}`} />
        <KpiCard icon="clipboard" tone="emerald" label="Assiduité"
          value={pct(dash.attendanceRate)}
          hint={dash.attendanceRate === null ? "Aucune séance pointée" : "Présences / séances pointées"} />
        {isAdmin && (
          <>
            <KpiCard icon="inbox" tone="amber" label="Nouvelles demandes"
              value={String(dash.nbNewLeads)}
              hint="En attente de premier contact" />
            <KpiCard icon="wallet" tone="emerald" label="Encaissé"
              value={fmtDH(collected)}
              hint={partialCount > 0 ? `${partialCount} paiement(s) partiel(s) en cours` : "Paiements suivis"} />
            <KpiCard icon="chart" tone="royal" label="Recouvrement"
              value={pct(dash.payments.recoveryRate)}
              hint="Part encaissée du suivi" />
            <KpiCard icon="alert" tone="rose" label="Paiements en retard"
              value={String(dash.payments.nbOverdue)}
              hint={dash.payments.nbOverdue > 0 ? fmtDH(dash.payments.overdue) : "Rien en retard"} />
          </>
        )}
      </ul>

      <div className={`grid gap-5 ${isAdmin ? "lg:grid-cols-2" : ""}`}>
        <section className={cardCls} aria-label="Remplissage des groupes">
          <SectionTitle icon="groups" tone="aqua"
            sub="Inscrits par rapport à la capacité de chaque groupe.">
            Remplissage des groupes
          </SectionTitle>
          <FillChart data={data.groups.map((g) => ({
            name: g.name,
            inscrits: data.students.filter((s) => s.groupId === g.id).length,
            capacite: g.capacity,
          }))} />
        </section>
        {isAdmin && (
          <section className={cardCls} aria-label="Paiements suivis">
            <SectionTitle icon="wallet" tone="emerald"
              sub="Montants saisis par votre centre, en dirhams.">
              Paiements suivis
            </SectionTitle>
            <PaymentsChart data={[
              { name: "Payé", value: dash.payments.paid },
              { name: "Partiel", value: data.payments
                  .filter((p) => !p.paidOn && amountPaidOf(p) > 0)
                  .reduce((n, p) => n + amountPaidOf(p), 0) },
              { name: "En attente", value: dash.payments.pending },
              { name: "En retard", value: dash.payments.overdue },
            ]} />
          </section>
        )}
      </div>

      <section className={cardCls} aria-label="Alertes">
        <SectionTitle icon="alert" tone="rose"
          sub={isAdmin
            ? "Groupes, présence, échéances et emploi du temps, calculés automatiquement."
            : "Groupes, présence et emploi du temps, calculés automatiquement."}>
          Alertes calculées ({centreAlerts.length})
        </SectionTitle>
        {centreAlerts.length === 0 ? (
          <p className="flex items-center gap-2 rounded-2xl bg-emerald-soft px-4 py-3 text-sm font-medium text-emerald-deep">
            <Icon name="check" className="h-4 w-4" />
            Rien à signaler : groupes, présence{isAdmin ? ", échéances" : ""} et emploi du temps sont sains.
          </p>
        ) : (
          <ul className="space-y-2">
            {centreAlerts.slice(0, 30).map((a, i) => {
              const sev = SEVERITY[a.severity] ?? SEVERITY.info;
              return (
                <li key={`${a.kind}-${a.refId}-${i}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-sm">
                  <Pill tone={sev.tone}>
                    <Icon name={sev.icon} className="h-3.5 w-3.5" /> {sev.label}
                  </Pill>
                  <span className="min-w-52 flex-1 text-ink-soft">{a.message}</span>
                </li>
              );
            })}
          </ul>
        )}
        {centreAlerts.length > 30 && (
          <p className="mt-3 text-xs text-muted">
            … et {centreAlerts.length - 30} autre(s) alerte(s).
          </p>
        )}
      </section>
    </div>
  );
}
