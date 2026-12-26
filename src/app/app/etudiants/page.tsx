import { btnGhostCls, Empty, inputCls, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { searchStudents, studentAbsences } from "@/lib/domain/kalima";
import { requireUser } from "@/lib/session";
import { AddStudentForm, StudentAccountCell } from "@/components/AdminForms";
import { deleteStudent } from "../actions";

export const dynamic = "force-dynamic";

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
  const students = searchStudents(data, q);
  const groupName = (id: string | null) =>
    data.groups.find((g) => g.id === id)?.name ?? "Sans groupe";
  return (
    <div>
      <PageTitle title="Étudiants" sub={`${data.students.length} inscrit(s) dans votre centre.`} />
      {erreur === "groupe-complet" && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800">
          Groupe complet : choisissez un autre groupe.
        </p>
      )}

      {isAdmin && (
        <AddStudentForm today={todayIso()}
          groups={data.groups.map((g) => ({ id: g.id, name: g.name }))} />
      )}

      <form className="mb-4 flex gap-2" role="search">
        <label className="sr-only" htmlFor="q">Rechercher un étudiant</label>
        <input id="q" name="q" defaultValue={q} placeholder="Rechercher (nom, groupe, langue)…"
          className={`${inputCls} max-w-sm`} />
        <button className={btnGhostCls}>Rechercher</button>
      </form>

      {students.length === 0 ? (
        <Empty text="Aucun étudiant ne correspond. Ajoutez-en un ci-dessus ou convertissez une demande." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-teal-deep/15 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-teal-soft">
              <tr>
                <th className="px-4 py-3">Nom</th><th className="px-4 py-3">Groupe</th>
                <th className="px-4 py-3">Inscrit le</th><th className="px-4 py-3">Absences</th>
                <th className="px-4 py-3">Source</th>
                {isAdmin && <th className="px-4 py-3">Compte élève</th>}
                {isAdmin && <th className="px-4 py-3"><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-t border-teal-deep/10">
                  <td className="px-4 py-2.5 font-medium">{s.name}</td>
                  <td className="px-4 py-2.5">{groupName(s.groupId)}</td>
                  <td className="px-4 py-2.5">{s.enrolledOn}</td>
                  <td className="px-4 py-2.5">{studentAbsences(data, s.id)}</td>
                  <td className="px-4 py-2.5">{s.source}</td>
                {isAdmin && (
                  <td className="px-4 py-2.5">
                    <StudentAccountCell studentId={s.id}
                      accountEmail={accounts.get(s.id) ?? null} />
                  </td>
                )}
                  {isAdmin && (
                    <td className="px-4 py-2.5 text-right">
                      <form action={deleteStudent}>
                        <input type="hidden" name="id" value={s.id} />
                        <button className="text-clay hover:underline" aria-label={`Supprimer ${s.name}`}>
                          Supprimer
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
