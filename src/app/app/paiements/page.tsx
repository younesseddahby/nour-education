import Link from "next/link";
import {
  Avatar, btnCls, btnGhostCls, cardCls, Empty, Field, FilterChip,
  fmtDate, fmtDH, Icon, inputCls, KpiCard, PageTitle, pct, Pill,
  SectionTitle, tableWrapCls, tdCls, thCls, type Tone,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import {
  paymentStatus, reminderMessage, whatsappLink,
} from "@/lib/domain/kalima";
import type { Payment, Student } from "@/lib/domain/types";
import { requireAdmin } from "@/lib/session";
import {
  addPayment, deletePayment, generateMonthlyFees, markPaid,
  recordPartialPayment,
} from "../actions";

export const dynamic = "force-dynamic";

type PaymentExtra = Payment & { amountPaid?: number };
type StudentExtra = Student & { parentPhone?: string };

const STATUS_TONE: Record<string, Tone> = {
  "payé": "emerald", "partiel": "royal",
  "en attente": "amber", "en retard": "rose",
};
const STATUS_FILTERS = ["payé", "partiel", "en attente", "en retard"] as const;

export default async function PaiementsPage({
  searchParams,
}: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { centre } = await requireAdmin();
  const { status = "", q = "" } = await searchParams;
  const data = await getRepo().getCentreData(centre.id);
  const today = todayIso();
  const students = data.students as StudentExtra[];
  const studentOf = (id: string) => students.find((s) => s.id === id);

  const amountPaidOf = (p: PaymentExtra) =>
    p.amountPaid ?? (p.paidOn ? p.amount : 0);
  const balanceOf = (p: PaymentExtra) => Math.max(0, p.amount - amountPaidOf(p));
  const statusOf = (p: PaymentExtra): string => paymentStatus(p, today);

  const all = [...(data.payments as PaymentExtra[])]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const collected = all.reduce((n, p) => n + amountPaidOf(p), 0);
  const remaining = all.reduce((n, p) => n + balanceOf(p), 0);
  const overdueRemaining = all
    .filter((p) => statusOf(p) === "en retard")
    .reduce((n, p) => n + balanceOf(p), 0);
  const total = collected + remaining;
  const recovery = total > 0 ? collected / total : null;
  const partialCount = all.filter((p) => statusOf(p) === "partiel").length;

  const needle = q.trim().toLowerCase();
  const payments = all.filter((p) => {
    if (status && statusOf(p) !== status) return false;
    if (needle && !(studentOf(p.studentId)?.name ?? "").toLowerCase().includes(needle)) {
      return false;
    }
    return true;
  });
  const href = (s: string) => {
    const params = new URLSearchParams();
    if (s) params.set("status", s);
    if (q) params.set("q", q);
    const qs = params.toString();
    return qs ? `/app/paiements?${qs}` : "/app/paiements";
  };
  const currentMonth = today.slice(0, 7);

  return (
    <div>
      <PageTitle title="Paiements suivis"
        sub="Aucun tarif imposé : chaque montant est saisi par votre centre, en dirhams. Suivi uniquement, pas d'encaissement en ligne. Les paiements partiels sont acceptés." />

      <ul className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <KpiCard icon="wallet" tone="emerald" label="Encaissé"
          value={fmtDH(collected)}
          hint={partialCount > 0 ? `Dont ${partialCount} partiel(s) en cours` : "Total reçu"} />
        <KpiCard icon="clock" tone="amber" label="Reste à encaisser"
          value={fmtDH(remaining)}
          hint={`${all.filter((p) => balanceOf(p) > 0).length} échéance(s) ouverte(s)`} />
        <KpiCard icon="alert" tone="rose" label="En retard"
          value={fmtDH(overdueRemaining)}
          hint={`${all.filter((p) => statusOf(p) === "en retard").length} échéance(s) dépassée(s)`} />
        <KpiCard icon="chart" tone="royal" label="Recouvrement"
          value={pct(recovery)}
          hint="Part encaissée du suivi" />
      </ul>

      <div className="mb-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        {students.length > 0 && (
          <form action={addPayment} className={cardCls}>
            <SectionTitle icon="plus" tone="emerald">
              Ajouter un paiement suivi
            </SectionTitle>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Étudiant">
                <select name="studentId" className={inputCls} required>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Montant (DH, saisi par vous)">
                <input name="amount" type="number" min={0.01} step="0.01"
                  inputMode="decimal" required className={inputCls}
                  placeholder="Ex. 300" />
              </Field>
              <Field label="Libellé">
                <input name="label" className={inputCls}
                  placeholder="Mensualité, inscription…" />
              </Field>
              <Field label="Échéance">
                <input name="dueDate" type="date" defaultValue={today}
                  required className={inputCls} />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-1.5 text-sm text-ink-soft">
                <input type="checkbox" name="paid" /> Déjà payé en totalité
              </label>
              <button className={btnCls}>
                <Icon name="plus" className="h-4 w-4" /> Ajouter
              </button>
            </div>
          </form>
        )}

        <form action={generateMonthlyFees} className={cardCls}>
          <SectionTitle icon="calendar" tone="royal"
            sub="Crée une mensualité pour chaque élève d'un groupe ayant un tarif mensuel défini.">
            Générer les mensualités
          </SectionTitle>
          <Field label="Mois concerné">
            <input name="month" type="month" defaultValue={currentMonth}
              required className={inputCls} />
          </Field>
          <button className={`${btnCls} mt-4 w-full`}>
            <Icon name="spark" className="h-4 w-4" />
            Générer pour ce mois
          </button>
          <p className="mt-2.5 text-xs leading-relaxed text-muted">
            Les groupes sans tarif mensuel sont ignorés — définissez-le
            dans Groupes.
          </p>
        </form>
      </div>

      <div className={tableWrapCls}>
        {/* Barre d'outils dans la carte du tableau */}
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap gap-1.5" aria-label="Filtrer par statut">
            <FilterChip href={href("")} active={!status}>
              Tous ({all.length})
            </FilterChip>
            {STATUS_FILTERS.map((s) => (
              <FilterChip key={s} href={href(s)} active={status === s}>
                {s[0].toUpperCase() + s.slice(1)}
                {" "}({all.filter((p) => statusOf(p) === s).length})
              </FilterChip>
            ))}
          </div>
          <form className="flex flex-wrap items-center gap-2" role="search">
            {status && <input type="hidden" name="status" value={status} />}
            <label className="relative">
              <span className="sr-only">Rechercher un étudiant</span>
              <Icon name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input name="q" defaultValue={q} placeholder="Nom de l'élève…"
                className={`${inputCls} w-48 ps-9`} />
            </label>
            <button className={btnGhostCls}>Rechercher</button>
          </form>
          <a href="/api/export/payments" download
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-white px-3.5 py-2 text-sm font-medium text-ink transition hover:border-royal hover:bg-royal-soft hover:text-royal-deep">
            <Icon name="download" className="h-4 w-4" /> Exporter CSV
          </a>
        </div>

        {payments.length === 0 ? (
          <div className="p-5">
            <Empty icon="wallet"
              text={all.length === 0
                ? "Aucun paiement suivi pour l'instant. Ajoutez-en un ci-dessus ou générez les mensualités du mois."
                : "Aucun paiement ne correspond à ces filtres."} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[13px]">
              <thead className="border-b border-line bg-paper">
                <tr>
                  <th className={thCls}>Étudiant</th>
                  <th className={thCls}>Libellé</th>
                  <th className={thCls}>Montant</th>
                  <th className={thCls}>Payé</th>
                  <th className={thCls}>Reste</th>
                  <th className={thCls}>Échéance</th>
                  <th className={thCls}>Statut</th>
                  <th className={thCls}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payments.map((p) => {
                  const st = statusOf(p);
                  const paid = amountPaidOf(p);
                  const balance = balanceOf(p);
                  const student = studentOf(p.studentId);
                  const phone = student?.parentPhone || student?.phone;
                  const wa = st !== "payé" && phone
                    ? whatsappLink(phone, reminderMessage(data, p, centre.name))
                    : null;
                  return (
                    <tr key={p.id}>
                      <td className={tdCls}>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={student?.name ?? "?"} />
                          <span className="font-semibold text-ink">
                            {student?.name ?? "Étudiant supprimé"}
                          </span>
                        </span>
                      </td>
                      <td className={`${tdCls} text-ink-soft`}>{p.label || "—"}</td>
                      <td className={`${tdCls} whitespace-nowrap font-medium text-ink`}>
                        {fmtDH(p.amount)}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap text-emerald-deep`}>
                        {paid > 0 ? fmtDH(paid) : "—"}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap font-semibold ${balance > 0 ? "text-warn" : "text-muted"}`}>
                        {balance > 0 ? fmtDH(balance) : "—"}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap text-ink-soft`}>
                        {fmtDate(p.dueDate)}
                      </td>
                      <td className={tdCls}>
                        <Pill tone={STATUS_TONE[st] ?? "neutral"}>
                          {st}{p.paidOn ? ` le ${fmtDate(p.paidOn)}` : ""}
                        </Pill>
                        {st === "partiel" && (
                          <span className="mt-1.5 block h-1.5 w-24 overflow-hidden rounded-full bg-paper-deep"
                            role="img" aria-label={`${fmtDH(paid)} payés sur ${fmtDH(p.amount)}`}>
                            <span className="block h-full rounded-full bg-royal"
                              style={{ width: `${Math.min(100, (paid / p.amount) * 100)}%` }} />
                          </span>
                        )}
                      </td>
                      <td className={tdCls}>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {balance > 0 && (
                            <form action={recordPartialPayment}
                              className="flex items-center gap-1.5">
                              <input type="hidden" name="id" value={p.id} />
                              <label className="sr-only" htmlFor={`partial-${p.id}`}>
                                Montant encaissé pour {student?.name ?? "cet élève"} (DH)
                              </label>
                              <input id={`partial-${p.id}`} name="amount" type="number"
                                min={0.01} max={balance} step="0.01" inputMode="decimal"
                                required placeholder="DH"
                                className="w-[4.5rem] rounded-lg border border-line-strong px-2 py-1.5 text-sm" />
                              <button className="rounded-lg bg-ink px-3 py-1.5 text-[13px] font-semibold text-white transition hover:bg-black">
                                Encaisser
                              </button>
                            </form>
                          )}
                          {st !== "payé" && (
                            <form action={markPaid}>
                              <input type="hidden" name="id" value={p.id} />
                              <button className="rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-emerald-deep transition hover:bg-emerald-soft">
                                Tout payer
                              </button>
                            </form>
                          )}
                          {wa && (
                            <a href={wa} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-emerald-deep transition hover:bg-emerald-soft"
                              aria-label={`Relancer ${student?.name ?? ""} sur WhatsApp`}>
                              <Icon name="chat" className="h-4 w-4" /> Relance
                            </a>
                          )}
                          <Link href={`/app/paiements/recu/${p.id}`}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-royal transition hover:bg-royal-soft"
                            aria-label={`Reçu pour ${student?.name ?? "cet élève"}`}>
                            <Icon name="receipt" className="h-4 w-4" /> Reçu
                          </Link>
                          <form action={deletePayment}>
                            <input type="hidden" name="id" value={p.id} />
                            <button className="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-muted transition hover:bg-rose-soft hover:text-rose-deep"
                              aria-label={`Supprimer le paiement de ${student?.name ?? ""}`}>
                              Supprimer
                            </button>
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
    </div>
  );
}
