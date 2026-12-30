import {
  Avatar, btnGhostCls, cardCls, Empty, FilterChip, fmtDate, Icon,
  PageTitle, Pill, type Tone,
} from "@/components/ui";
import { ConvertLeadForm } from "@/components/AdminForms";
import { getRepo } from "@/lib/db";
import { leadFollowUpMessage, whatsappLink } from "@/lib/domain/kalima";
import type { Lead } from "@/lib/domain/types";
import { requireAdmin } from "@/lib/session";
import { setLeadStatus } from "../actions";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<Lead["status"], string> = {
  nouveau: "Nouveau", contacte: "Contacté", converti: "Converti", archive: "Archivé",
};
const STATUS_TONE: Record<Lead["status"], Tone> = {
  nouveau: "amber", contacte: "royal", converti: "emerald", archive: "neutral",
};
const KIND_LABEL: Record<Lead["kind"], string> = {
  inscription: "Demande d'inscription", test: "Test de niveau", reservation: "Réservation",
};
const KIND_TONE: Record<Lead["kind"], Tone> = {
  inscription: "royal", test: "violet", reservation: "aqua",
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
}: {
  searchParams: Promise<{ erreur?: string; status?: string; kind?: string }>;
}) {
  const { centre } = await requireAdmin();
  const { erreur, status = "", kind = "" } = await searchParams;
  const data = await getRepo().getCentreData(centre.id);
  const all = [...data.leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const leads = all.filter(
    (l) => (!status || l.status === status) && (!kind || l.kind === kind),
  );
  const countBy = (fn: (l: Lead) => boolean) => all.filter(fn).length;
  const href = (s: string, k: string) => {
    const q = new URLSearchParams();
    if (s) q.set("status", s);
    if (k) q.set("kind", k);
    const qs = q.toString();
    return qs ? `/app/demandes?${qs}` : "/app/demandes";
  };

  return (
    <div>
      <PageTitle title="Demandes de la vitrine"
        sub="Demandes d'inscription, tests de niveau (Manara) et réservations vocales/écrites (Sawtna) arrivent ici. Relancez par WhatsApp, puis convertissez en élève inscrit en un clic." />

      {erreur === "groupe-complet" && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-deep">
          <Icon name="alert" className="h-4 w-4" />
          Groupe complet : choisissez un autre groupe pour la conversion.
        </p>
      )}

      {/* Barre de filtres */}
      <div className="card mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
          <Icon name="filter" className="h-4 w-4" /> Statut
        </span>
        <div className="flex flex-wrap gap-1.5">
          <FilterChip href={href("", kind)} active={!status}>
            Tous ({all.length})
          </FilterChip>
          {(Object.keys(STATUS_LABEL) as Lead["status"][]).map((s) => (
            <FilterChip key={s} href={href(s, kind)} active={status === s}>
              {STATUS_LABEL[s]} ({countBy((l) => l.status === s)})
            </FilterChip>
          ))}
        </div>
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
          Type
        </span>
        <div className="flex flex-wrap gap-1.5">
          <FilterChip href={href(status, "")} active={!kind}>Tous</FilterChip>
          {(Object.keys(KIND_LABEL) as Lead["kind"][]).map((k) => (
            <FilterChip key={k} href={href(status, k)} active={kind === k}>
              {KIND_LABEL[k]} ({countBy((l) => l.kind === k)})
            </FilterChip>
          ))}
        </div>
      </div>

      {leads.length === 0 ? (
        <Empty icon="inbox"
          text={all.length === 0
            ? "Aucune demande pour l'instant. Partagez votre vitrine publique pour recevoir des tests et réservations."
            : "Aucune demande ne correspond à ces filtres."} />
      ) : (
        <ul className="space-y-4">
          {leads.map((lead) => {
            const wa = lead.phone
              ? whatsappLink(lead.phone, leadFollowUpMessage(lead, centre.name))
              : null;
            return (
              <li key={lead.id} className={cardCls}>
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={lead.studentName} tone={KIND_TONE[lead.kind]} />
                  <div className="min-w-40 flex-1">
                    <h2 className="font-bold tracking-tight text-ink">{lead.studentName}</h2>
                    <p className="text-xs text-muted">
                      {lead.reference} · reçue le {fmtDate(lead.createdAt)}
                    </p>
                  </div>
                  <Pill tone={KIND_TONE[lead.kind]}>{KIND_LABEL[lead.kind]}</Pill>
                  <Pill tone={STATUS_TONE[lead.status]}>{STATUS_LABEL[lead.status]}</Pill>
                </div>

                <ul className="mt-3.5 space-y-1 rounded-2xl bg-paper px-4 py-3 text-sm text-ink-soft">
                  {leadSummary(lead).map((line) => <li key={line}>{line}</li>)}
                </ul>

                <p className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
                  {lead.parentName && (
                    <span className="flex items-center gap-1.5">
                      <Icon name="user" className="h-4 w-4 text-muted" />
                      Parent : <strong className="text-ink">{lead.parentName}</strong>
                    </span>
                  )}
                  {lead.phone && (
                    <a className="flex items-center gap-1.5 font-medium text-royal hover:underline"
                      href={`tel:${lead.phone.replace(/\s/g, "")}`}>
                      <Icon name="phone" className="h-4 w-4" /> {lead.phone}
                    </a>
                  )}
                  {lead.email && (
                    <a className="flex items-center gap-1.5 font-medium text-royal hover:underline"
                      href={`mailto:${lead.email}`}>
                      <Icon name="mail" className="h-4 w-4" /> {lead.email}
                    </a>
                  )}
                </p>

                <div className="mt-4 flex flex-wrap items-end gap-2.5 border-t border-line pt-4">
                  {wa && lead.status !== "converti" && lead.status !== "archive" && (
                    <a href={wa} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-deep">
                      <Icon name="chat" className="h-4 w-4" />
                      Relancer sur WhatsApp
                    </a>
                  )}
                  {lead.status !== "converti" && (
                    <>
                      <ConvertLeadForm leadId={lead.id} leadEmail={lead.email}
                        groups={data.groups.map((g) => ({ id: g.id, name: g.name }))} />
                      {lead.status === "nouveau" && (
                        <form action={setLeadStatus}>
                          <input type="hidden" name="id" value={lead.id} />
                          <input type="hidden" name="status" value="contacte" />
                          <button className={btnGhostCls}>
                            <Icon name="check" className="h-4 w-4 text-royal" />
                            Marquer contacté
                          </button>
                        </form>
                      )}
                      {lead.status !== "archive" && (
                        <form action={setLeadStatus}>
                          <input type="hidden" name="id" value={lead.id} />
                          <input type="hidden" name="status" value="archive" />
                          <button className="px-2 py-2 text-sm font-medium text-muted transition hover:text-rose">
                            Archiver
                          </button>
                        </form>
                      )}
                    </>
                  )}
                  {lead.status === "converti" && (
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-deep">
                      <Icon name="check" className="h-4 w-4" />
                      Converti en élève inscrit
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
