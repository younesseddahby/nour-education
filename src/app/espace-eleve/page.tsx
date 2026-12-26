import { cardCls, Empty, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { WEEKDAYS } from "@/lib/domain/kalima";
import { requireStudent } from "@/lib/session";

export const dynamic = "force-dynamic";

const fmtAmount = (n: number) =>
  `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} DH`;

/**
 * Espace élève : uniquement les données de l'élève connecté
 * (groupe, séances, présence, paiements), filtrées côté serveur
 * par centre + studentId. Aucun accès au back-office.
 */
export default async function EspaceElevePage() {
  const { user, centre } = await requireStudent();
  const space = await getRepo().getStudentSpace(centre.id, user.studentId!);

  if (!space) {
    return (
      <div>
        <PageTitle title="Mon espace élève" sub={centre.name} />
        <Empty text="Votre fiche élève est introuvable. Contactez votre centre." />
      </div>
    );
  }

  const { student, group, teacher, slots, attendance, payments } = space;
  const sortedSlots = [...slots].sort(
    (a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const sortedAttendance = [...attendance].sort(
    (a, b) => b.sessionDate.localeCompare(a.sessionDate));
  const absences = attendance.filter((a) => !a.present).length;
  const sortedPayments = [...payments].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate));
  const due = payments.filter((p) => !p.paidOn);
  const dueTotal = due.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      <PageTitle
        title={`Bonjour ${student.name}`}
        sub={`${centre.name}${centre.isDemo ? " · centre fictif de démonstration" : ""}`}
      />

      <section className="grid gap-5 md:grid-cols-3">
        <article className={cardCls}>
          <h2 className="font-display text-lg font-bold text-teal-deep">Mon groupe</h2>
          {group ? (
            <ul className="mt-2 space-y-1 text-sm">
              <li><strong>{group.name}</strong></li>
              <li>{group.language} · niveau {group.level}</li>
              <li>Enseignant : {teacher?.name ?? "À confirmer"}</li>
              {group.room && <li>Salle : {group.room}</li>}
              <li>Inscrit le {student.enrolledOn}</li>
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink/70">
              Groupe pas encore attribué — le centre vous le confirmera.
            </p>
          )}
        </article>

        <article className={cardCls}>
          <h2 className="font-display text-lg font-bold text-teal-deep">Mes séances</h2>
          {sortedSlots.length === 0 ? (
            <p className="mt-2 text-sm text-ink/70">Horaires à confirmer.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {sortedSlots.map((s) => (
                <li key={s.id}>
                  <strong>{WEEKDAYS[s.weekday]}</strong> · {s.start}–{s.end}
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className={cardCls}>
          <h2 className="font-display text-lg font-bold text-teal-deep">Ma présence</h2>
          <p className="mt-2 text-sm">
            {attendance.length - absences} présence(s) · {absences} absence(s)
            sur {attendance.length} séance(s) pointée(s).
          </p>
        </article>
      </section>

      <section className={cardCls} aria-labelledby="presence">
        <h2 id="presence" className="font-display text-xl font-bold">Historique de présence</h2>
        {sortedAttendance.length === 0 ? (
          <p className="mt-2 text-sm text-ink/70">Aucune séance pointée pour l&apos;instant.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {sortedAttendance.map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm">
                <span>{a.sessionDate}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  a.present ? "bg-teal-soft text-teal-deep" : "bg-red-50 text-red-800"}`}>
                  {a.present ? "Présent" : "Absent"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardCls} aria-labelledby="paiements">
        <h2 id="paiements" className="font-display text-xl font-bold">Mes paiements</h2>
        <p className="mt-1 text-sm text-ink/70">
          {due.length === 0
            ? "Rien à payer pour l'instant. Merci !"
            : `Reste à payer : ${fmtAmount(dueTotal)} (${due.length} échéance(s)).`}
        </p>
        {sortedPayments.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-ink/60">
                  <th className="py-2 pr-4">Libellé</th>
                  <th className="py-2 pr-4">Montant</th>
                  <th className="py-2 pr-4">Échéance</th>
                  <th className="py-2">Statut</th>
                </tr>
              </thead>
              <tbody>
                {sortedPayments.map((p) => (
                  <tr key={p.id} className="border-t border-teal-deep/10">
                    <td className="py-2 pr-4">{p.label || "Paiement"}</td>
                    <td className="py-2 pr-4 font-medium">{fmtAmount(p.amount)}</td>
                    <td className="py-2 pr-4">{p.dueDate}</td>
                    <td className="py-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        p.paidOn ? "bg-teal-soft text-teal-deep" : "bg-saffron-soft"}`}>
                        {p.paidOn ? `Payé le ${p.paidOn}` : "À payer"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
