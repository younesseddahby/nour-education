import {
  Avatar, btnGhostCls, Empty, fmtDate, fmtDH, Icon, inputCls,
  PageTitle, Pill, tableWrapCls, tdCls, thCls, toneFor,
} from "@/components/ui";
import { AddStudentForm, StudentAccountCell } from "@/components/AdminForms";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { searchStudents, studentAbsences, studentBalance } from "@/lib/domain/kalima";
import type { Student } from "@/lib/domain/types";
import { requireUser } from "@/lib/session";
import { deleteStudent } from "../actions";

export const dynamic = "force-dynamic";

type StudentExtra = Student & {
  parentName?: string; parentPhone?: string; parentEmail?: string;
  birthdate?: string | null; archived?: boolean; archivedAt?: string | null;
};

const SOURCE_LABEL: Record<Student["source"], string> = {
  manuel: "Manuel", test: "Test de niveau", reservation: "Réservation",
  inscription: "Inscription", demo: "Démo",
};

export default async function EtudiantsPage({
  searchParams,
}: { searchParams: Promise<{ q?: string; erreur?: string }> }) {
  const { user, centre } = await requireUser();
  const { q = "", erreur } = await searchParams;
  const isAdmin = user.role === "admin";
  const repo = getRepo();
  const data = await repo.getCentreData(centre.id);
  const accounts = isAdmin
    ? new Map((await repo.listUsers(centre.id))
        .filter((u) => u.role === "eleve" && u.studentId)
        .map((u) => [u.studentId as string, u.email]))
    : new Map<string, string>();
  const students = searchStudents(data, q) as StudentExtra[];
  const groupOf = (id: string | null) => data.groups.find((g) => g.id === id);

  const balanceOf = (studentId: string): number => {
    const raw: unknown = studentBalance(data, studentId);
    if (typeof raw === "number") return raw;
    if (raw && typeof raw === "object") {
      const o = raw as Record<string, unknown>;
      for (const key of ["balance", "due", "remaining", "reste"]) {
        if (typeof o[key] === "number") return o[key] as number;
      }
    }
    return 0;
  };

  return (
    <div>
      <PageTitle title="Étudiants"
        sub={`${data.students.length} inscrit(s) dans votre centre${isAdmin ? " — solde restant, contact parent et compte élève pour chacun" : ""}.`} />

      {erreur === "groupe-complet" && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-deep">
          <Icon name="alert" className="h-4 w-4" />
          Groupe complet : choisissez un autre groupe.
        </p>
      )}

      {isAdmin && (
        <AddStudentForm today={todayIso()}
          groups={data.groups.map((g) => ({ id: g.id, name: g.name }))} />
      )}

      <div className={tableWrapCls}>
        {/* Barre d'outils dans la carte du tableau */}
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <form className="flex flex-1 flex-wrap items-center gap-2" role="search">
            <label className="relative min-w-56 flex-1 sm:max-w-sm">
              <span className="sr-only">Rechercher un étudiant</span>
              <Icon name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input name="q" defaultValue={q}
                placeholder="Rechercher (nom, groupe, langue)…"
                className={`${inputCls} ps-9`} />
            </label>
            <button className={btnGhostCls}>Rechercher</button>
            {q && (
              <a href="/app/etudiants" className="text-sm font-medium text-muted hover:text-ink">
                Réinitialiser
              </a>
            )}
          </form>
          <span className="text-sm text-muted">{students.length} résultat(s)</span>
          {isAdmin && (
            <a href="/api/export/students" download
              className="inline-flex items-center gap-1.5 rounded-xl border border-line-strong bg-white px-3.5 py-2 text-sm font-medium text-ink transition hover:border-royal hover:bg-royal-soft hover:text-royal-deep">
              <Icon name="download" className="h-4 w-4" /> Exporter CSV
            </a>
          )}
        </div>

        {students.length === 0 ? (
          <div className="p-5">
            <Empty icon="students"
              text={q
                ? `Aucun étudiant ne correspond à « ${q} ».`
                : "Aucun étudiant pour l'instant. Ajoutez-en un ci-dessus ou convertissez une demande."} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="border-b border-line bg-paper">
                <tr>
                  <th className={thCls}>Élève</th>
                  <th className={thCls}>Groupe</th>
                  <th className={thCls}>Contact parent</th>
                  <th className={thCls}>Inscrit le</th>
                  <th className={thCls}>Absences</th>
                  {isAdmin && <th className={thCls}>Solde restant</th>}
                  <th className={thCls}>Source</th>
                  {isAdmin && <th className={thCls}>Compte élève</th>}
                  {isAdmin && <th className={thCls}><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {students.map((s) => {
                  const group = groupOf(s.groupId);
                  const absences = studentAbsences(data, s.id);
                  const balance = isAdmin ? balanceOf(s.id) : 0;
                  const archived = Boolean(s.archived || s.archivedAt);
                  return (
                    <tr key={s.id} className={archived ? "opacity-60" : undefined}>
                      <td className={tdCls}>
                        <span className="flex items-center gap-3">
                          <Avatar name={s.name} />
                          <span>
                            <span className="block font-semibold text-ink">{s.name}</span>
                            {s.phone && (
                              <a href={`tel:${s.phone.replace(/\s/g, "")}`}
                                className="text-xs text-muted hover:text-royal hover:underline">
                                {s.phone}
                              </a>
                            )}
                            {archived && <Pill tone="neutral">Archivé</Pill>}
                          </span>
                        </span>
                      </td>
                      <td className={tdCls}>
                        {group
                          ? <Pill tone={toneFor(group.language)}>{group.name}</Pill>
                          : <span className="text-muted">Sans groupe</span>}
                      </td>
                      <td className={tdCls}>
                        {s.parentName || s.parentPhone || s.parentEmail ? (
                          <span className="block space-y-0.5">
                            {s.parentName && <span className="block font-medium text-ink">{s.parentName}</span>}
                            {s.parentPhone && (
                              <a href={`tel:${s.parentPhone.replace(/\s/g, "")}`}
                                className="block text-xs text-royal hover:underline">
                                {s.parentPhone}
                              </a>
                            )}
                            {s.parentEmail && (
                              <a href={`mailto:${s.parentEmail}`}
                                className="block text-xs text-muted hover:text-royal hover:underline">
                                {s.parentEmail}
                              </a>
                            )}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap text-ink-soft`}>
                        {fmtDate(s.enrolledOn)}
                      </td>
                      <td className={tdCls}>
                        {absences === 0
                          ? <Pill tone="emerald">0</Pill>
                          : absences >= 3
                            ? <Pill tone="rose">{absences} absences</Pill>
                            : <Pill tone="amber">{absences}</Pill>}
                      </td>
                      {isAdmin && (
                        <td className={tdCls}>
                          {balance > 0
                            ? <Pill tone="amber">{fmtDH(balance)} à payer</Pill>
                            : <Pill tone="emerald">À jour</Pill>}
                        </td>
                      )}
                      <td className={tdCls}>
                        <Pill tone="neutral">{SOURCE_LABEL[s.source] ?? s.source}</Pill>
                      </td>
                      {isAdmin && (
                        <td className={tdCls}>
                          <StudentAccountCell studentId={s.id}
                            accountEmail={accounts.get(s.id) ?? null} />
                        </td>
                      )}
                      {isAdmin && (
                        <td className={`${tdCls} text-right`}>
                          {!archived && (
                            <form action={deleteStudent}>
                              <input type="hidden" name="id" value={s.id} />
                              <button
                                className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-rose-soft hover:text-rose-deep"
                                aria-label={`Archiver ${s.name}`}
                                title="Archive la fiche : l'historique (présence, paiements) est conservé.">
                                Archiver
                              </button>
                            </form>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {isAdmin && (
        <p className="mt-3 text-xs text-muted">
          « Archiver » retire l&apos;élève des listes actives sans effacer
          son historique de présence et de paiements.
        </p>
      )}
    </div>
  );
}
