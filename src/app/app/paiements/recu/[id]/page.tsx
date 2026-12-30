import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { fmtDate, fmtDH, Icon, Pill } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { paymentStatus } from "@/lib/domain/kalima";
import type { Payment } from "@/lib/domain/types";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Reçu imprimable d'un paiement suivi (admin du centre uniquement).
 * Le paiement est cherché dans les données du centre connecté :
 * un identifiant d'un autre centre donne un 404.
 */
export default async function RecuPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const { centre } = await requireAdmin();
  const { id } = await params;
  const data = await getRepo().getCentreData(centre.id);
  const payment = (data.payments as (Payment & { amountPaid?: number; deletedAt?: string | null })[])
    .find((p) => p.id === id && !p.deletedAt);
  if (!payment) notFound();

  const student = data.students.find((s) => s.id === payment.studentId);
  const group = data.groups.find((g) => g.id === student?.groupId);
  const amountPaid = payment.amountPaid ?? (payment.paidOn ? payment.amount : 0);
  const balance = Math.max(0, payment.amount - amountPaid);
  const status: string = paymentStatus(payment, todayIso());

  const rows: [string, string][] = [
    ["Élève", student?.name ?? "—"],
    ...(group ? [["Groupe", `${group.name} · ${group.language} ${group.level}`] as [string, string]] : []),
    ["Libellé", payment.label || "Paiement suivi"],
    ["Échéance", fmtDate(payment.dueDate)],
    ...(payment.paidOn
      ? [["Payé le", fmtDate(payment.paidOn)] as [string, string]]
      : []),
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/app/paiements"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:text-royal-deep hover:underline">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> Retour aux paiements
        </Link>
        <PrintButton />
      </div>

      <article className="card overflow-hidden rounded-3xl" aria-label="Reçu de paiement">
        <div className="h-2 bg-royal" aria-hidden="true" />
        <div className="p-7 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
            <div className="flex items-start gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-royal text-lg font-black text-white"
                aria-hidden="true">
                {centre.name.trim().slice(0, 1).toUpperCase()}
              </span>
              <div>
                <p className="text-xl font-black tracking-tight text-ink">{centre.name}</p>
                {centre.city && <p className="text-sm text-muted">{centre.city}</p>}
                {centre.isDemo && (
                  <p className="mt-1 text-xs font-bold text-warn">
                    Centre fictif de démonstration — reçu sans valeur
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <h1 className="text-2xl font-black tracking-tight text-ink">Reçu</h1>
              <p className="mt-0.5 text-sm text-muted">
                N° <span className="font-mono font-semibold text-ink-soft">
                  {payment.id.slice(0, 8).toUpperCase()}
                </span>
              </p>
              <p className="text-sm text-muted">Émis le {fmtDate(todayIso())}</p>
            </div>
          </header>

          <dl className="divide-y divide-line">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                <dt className="font-medium text-muted">{label}</dt>
                <dd className="font-semibold text-ink">{value}</dd>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <dt className="font-medium text-muted">Statut</dt>
              <dd>
                <Pill tone={
                  status === "payé" ? "emerald"
                  : status === "partiel" ? "royal"
                  : status === "en retard" ? "rose" : "amber"}>
                  {status}
                </Pill>
              </dd>
            </div>
          </dl>

          <div className="mt-6 space-y-2 rounded-2xl bg-paper p-5">
            <p className="flex justify-between text-sm">
              <span className="text-muted">Montant total</span>
              <strong className="text-ink">{fmtDH(payment.amount)}</strong>
            </p>
            <p className="flex justify-between text-sm">
              <span className="text-muted">Montant payé</span>
              <strong className="text-emerald-deep">{fmtDH(amountPaid)}</strong>
            </p>
            <p className="flex justify-between border-t border-line pt-2.5">
              <span className="font-semibold text-ink">Reste à payer</span>
              <strong className={`text-lg ${balance > 0 ? "text-warn" : "text-emerald-deep"}`}>
                {fmtDH(balance)}
              </strong>
            </p>
          </div>

          <footer className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-xs text-xs leading-relaxed text-muted">
              Reçu émis par {centre.name} pour le suivi interne des
              paiements. Aucun encaissement n&apos;a lieu en ligne sur la
              plateforme.
            </p>
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">
                Signature du centre
              </p>
              <p className="mt-10 w-44 border-t border-line-strong pt-1.5 text-xs text-muted">
                {centre.name}
              </p>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
