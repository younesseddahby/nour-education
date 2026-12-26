import { btnGhostCls, cardCls, Empty, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import type { Lead } from "@/lib/domain/types";
import { requireAdmin } from "@/lib/session";
import { ConvertLeadForm } from "@/components/AdminForms";
import { setLeadStatus } from "../actions";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<Lead["status"], string> = {
  nouveau: "Nouveau", contacte: "Contacté", converti: "Converti", archive: "Archivé",
};

function leadSummary(lead: Lead): string[] {
  const d = lead.detail;
  if (lead.kind === "test") {
    return [
      `Test ${String(d.subject ?? "")} · ${String(d.level ?? "")} · objectif : ${String(d.goal ?? "")}`,
      `Score ${String(d.scorePct ?? "?")} % — ${String(d.bandLabel ?? "")} (${String(d.correctCount ?? "?")}/${String(d.questionCount ?? "?")})`,
      `Recommandation : ${String(d.sessionsPerWeek ?? "?")} séance(s)/semaine × ${String(d.cycleWeeks ?? "?")} semaines — ${String(d.format ?? "")}`,
    ];
  }
  if (lead.kind === "inscription") {
    const lines = [
      `Inscription : ${String(d.language ?? "")} · niveau déclaré ${String(d.level ?? "")}`,
    ];
    if (d.birthDate) lines.push(`Né(e) le ${String(d.birthDate)}`);
    else if (d.age) lines.push(`Âge : ${String(d.age)} ans`);
    if (d.note) lines.push(`Message : ${String(d.note)}`);
    return lines;
  }
  return [
    `Séance d'essai : ${String(d.course ?? "")} · ${String(d.level ?? "")}`,
    `${String(d.day ?? "")}${d.dayDate ? ` ${String(d.dayDate)}` : ""} à ${String(d.time ?? "")}`,
  ];
}

export default async function DemandesPage({
  searchParams,
}: { searchParams: Promise<{ erreur?: string }> }) {
  const { centre } = await requireAdmin();
  const { erreur } = await searchParams;
  const data = await getRepo().getCentreData(centre.id);
  const leads = [...data.leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <PageTitle title="Demandes de la vitrine"
        sub="Demandes d'inscription, tests de niveau (Manara) et réservations vocales/écrites (Sawtna) arrivent ici. Convertissez en élève inscrit en un clic, avec compte élève si vous le souhaitez." />
      {erreur === "groupe-complet" && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800">
          Groupe complet : choisissez un autre groupe pour la conversion.
        </p>
      )}
      {leads.length === 0 ? (
        <Empty text="Aucune demande pour l'instant. Partagez votre vitrine publique pour recevoir des tests et réservations." />
      ) : (
        <ul className="space-y-4">
          {leads.map((lead) => (
            <li key={lead.id} className={cardCls}>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-bold text-teal-deep">
                  {lead.studentName}
                </h2>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  lead.kind === "inscription"
                    ? "bg-teal-deep text-white"
                    : lead.kind === "test" ? "bg-teal-soft text-teal-deep" : "bg-saffron-soft"}`}>
                  {lead.kind === "inscription"
                    ? "Demande d'inscription"
                    : lead.kind === "test" ? "Test de niveau" : "Réservation"}
                </span>
                <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold">
                  {STATUS_LABEL[lead.status]}
                </span>
                <span className="ml-auto text-xs text-ink/55">
                  {lead.reference} · {lead.createdAt.slice(0, 10)}
                </span>
              </div>
              <ul className="mt-2 space-y-0.5 text-sm text-ink/85">
                {leadSummary(lead).map((line) => <li key={line}>{line}</li>)}
                <li>
                  {lead.parentName && <>Parent : {lead.parentName} · </>}
                  Tél. : <a className="font-medium text-teal hover:underline" href={`tel:${lead.phone}`}>{lead.phone}</a>
                  {lead.email && <> · {lead.email}</>}
                </li>
              </ul>

              {lead.status !== "converti" && (
                <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-teal-deep/10 pt-4">
                  <ConvertLeadForm leadId={lead.id} leadEmail={lead.email}
                    groups={data.groups.map((g) => ({ id: g.id, name: g.name }))} />
                  {lead.status === "nouveau" && (
                    <form action={setLeadStatus}>
                      <input type="hidden" name="id" value={lead.id} />
                      <input type="hidden" name="status" value="contacte" />
                      <button className={btnGhostCls}>Marquer contacté</button>
                    </form>
                  )}
                  {lead.status !== "archive" && (
                    <form action={setLeadStatus}>
                      <input type="hidden" name="id" value={lead.id} />
                      <input type="hidden" name="status" value="archive" />
                      <button className="px-2 py-1.5 text-sm text-clay hover:underline">Archiver</button>
                    </form>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
