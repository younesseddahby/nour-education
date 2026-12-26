import { btnCls, btnGhostCls, cardCls, Empty, inputCls, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { attendanceRate } from "@/lib/domain/kalima";
import { pct } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { saveAttendance } from "../actions";

export const dynamic = "force-dynamic";

export default async function PresencePage({
  searchParams,
}: { searchParams: Promise<{ groupe?: string; date?: string }> }) {
  const { centre } = await requireUser();
  const params = await searchParams;
  const data = await getRepo().getCentreData(centre.id);
  const groupId = params.groupe && data.groups.some((g) => g.id === params.groupe)
    ? params.groupe : data.groups[0]?.id ?? "";
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
    ? params.date : todayIso();
  const students = data.students
    .filter((s) => s.groupId === groupId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const existing = new Map(
    data.attendance.filter((a) => a.sessionDate === date)
      .map((a) => [a.studentId, a.present]),
  );
  const groupRate = attendanceRate(
    data.attendance.filter((a) =>
      students.some((s) => s.id === a.studentId)),
  );

  return (
    <div>
      <PageTitle title="Présence"
        sub={`Assiduité du groupe : ${pct(groupRate)}. Admin et enseignants peuvent pointer.`} />

      <form className={`${cardCls} mb-6 flex flex-wrap items-end gap-3`} role="search">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/70">Groupe</span>
          <select name="groupe" defaultValue={groupId} className={inputCls}>
            {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink/70">Date de la séance</span>
          <input name="date" type="date" defaultValue={date} className={inputCls} />
        </label>
        <button className={btnGhostCls}>Afficher</button>
      </form>

      {students.length === 0 ? (
        <Empty text="Aucun étudiant dans ce groupe." />
      ) : (
        <form action={saveAttendance} className={cardCls}>
          <input type="hidden" name="sessionDate" value={date} />
          <ul className="divide-y divide-teal-deep/10">
            {students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-4 py-3">
                <span className="min-w-48 font-medium">{s.name}</span>
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="radio" name={`present:${s.id}`} value="1"
                    defaultChecked={existing.get(s.id) !== false} />
                  Présent
                </label>
                <label className="flex items-center gap-1.5 text-sm">
                  <input type="radio" name={`present:${s.id}`} value="0"
                    defaultChecked={existing.get(s.id) === false} />
                  Absent
                </label>
              </li>
            ))}
          </ul>
          <button className={`${btnCls} mt-4`}>Enregistrer la présence du {date}</button>
        </form>
      )}
    </div>
  );
}
