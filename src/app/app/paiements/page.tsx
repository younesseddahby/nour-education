import { btnCls, cardCls, Empty, Field, inputCls, PageTitle, pct } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { paymentStatus, paymentSummary, reminderMessage } from "@/lib/domain/kalima";
import { requireAdmin } from "@/lib/session";
import { addPayment, deletePayment, markPaid } from "../actions";

export const dynamic = "force-dynamic";

export default async function PaiementsPage() {
  const { centre } = await requireAdmin();
  const data = await getRepo().getCentreData(centre.id);
  const today = todayIso();
  const summary = paymentSummary(data, today);
  const studentName = (id: string) =>
    data.students.find((s) => s.id === id)?.name ?? "Étudiant supprimé";
  const payments = [...data.payments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div>
      <PageTitle title="Paiements suivis"
        sub="Aucun tarif imposé : chaque montant est saisi par votre centre. Suivi uniquement, pas d'encaissement en ligne." />

      <ul className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {([
          ["Payé", summary.paid], ["En attente", summary.pending],
          ["En retard", summary.overdue],
        ] as const).map(([label, value]) => (
          <li key={label} className={cardCls}>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink/55">{label}</p>
            <p className="font-display mt-1 text-2xl font-bold text-teal-deep">
              {value.toLocaleString("fr-FR")}
            </p>
          </li>
        ))}
        <li className={cardCls}>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/55">Recouvrement</p>
          <p className="font-display mt-1 text-2xl font-bold text-teal-deep">
            {pct(summary.recoveryRate)}
          </p>
        </li>
      </ul>

      {data.students.length > 0 && (
        <form action={addPayment} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5`}>
          <Field label="Étudiant">
            <select name="studentId" className={inputCls} required>
              {data.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Montant (saisi par vous)">
            <input name="amount" type="number" min={0} step="0.01" required className={inputCls} />
          </Field>
          <Field label="Libellé">
            <input name="label" className={inputCls} placeholder="Mensualité…" />
          </Field>
          <Field label="Échéance">
            <input name="dueDate" type="date" defaultValue={today} required className={inputCls} />
          </Field>
          <div className="flex items-end gap-3">
            <label className="flex items-center gap-1.5 pb-2 text-sm">
              <input type="checkbox" name="paid" /> Déjà payé
            </label>
            <button className={btnCls}>Ajouter</button>
          </div>
        </form>
      )}

      {payments.length === 0 ? (
        <Empty text="Aucun paiement suivi pour l'instant." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-teal-deep/15 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-teal-soft">
              <tr>
                <th className="px-4 py-3">Étudiant</th><th className="px-4 py-3">Libellé</th>
                <th className="px-4 py-3">Montant</th><th className="px-4 py-3">Échéance</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => {
                const status = paymentStatus(p, today);
                return (
                  <tr key={p.id} className="border-t border-teal-deep/10 align-top">
                    <td className="px-4 py-2.5 font-medium">{studentName(p.studentId)}</td>
                    <td className="px-4 py-2.5">{p.label || "—"}</td>
                    <td className="px-4 py-2.5">{p.amount.toLocaleString("fr-FR")}</td>
                    <td className="px-4 py-2.5">{p.dueDate}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        status === "payé" ? "bg-teal-soft text-teal-deep"
                        : status === "en retard" ? "bg-red-100 text-red-800"
                        : "bg-saffron-soft"}`}>
                        {status}{p.paidOn ? ` le ${p.paidOn}` : ""}
                      </span>
                      {status !== "payé" && (
                        <details className="mt-1.5">
                          <summary className="cursor-pointer text-xs text-teal hover:underline">
                            Message de relance
                          </summary>
                          <pre className="mt-1 max-w-sm whitespace-pre-wrap rounded-xl bg-paper p-3 text-xs">
                            {reminderMessage(data, p, centre.name)}
                          </pre>
                        </details>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-3">
                        {status !== "payé" && (
                          <form action={markPaid}>
                            <input type="hidden" name="id" value={p.id} />
                            <button className="font-medium text-teal hover:underline">Marquer payé</button>
                          </form>
                        )}
                        <form action={deletePayment}>
                          <input type="hidden" name="id" value={p.id} />
                          <button className="text-clay hover:underline">Supprimer</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
