import { btnCls, cardCls, Field, inputCls, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { scheduleConflicts, WEEKDAYS } from "@/lib/domain/kalima";
import { requireUser } from "@/lib/session";
import { addSlot, deleteSlot } from "../actions";

export const dynamic = "force-dynamic";

export default async function EmploiDuTempsPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const isAdmin = user.role === "admin";
  const conflicts = scheduleConflicts(data);
  const groupOf = (id: string) => data.groups.find((g) => g.id === id);

  return (
    <div>
      <PageTitle title="Emploi du temps hebdomadaire"
        sub="Créneaux récurrents ; les conflits enseignant/salle sont détectés automatiquement." />

      {conflicts.length > 0 && (
        <ul className="mb-5 space-y-2" aria-label="Conflits détectés">
          {conflicts.map((c, i) => (
            <li key={i} className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-900">
              <strong>Conflit :</strong> {c.message}
            </li>
          ))}
        </ul>
      )}

      {isAdmin && data.groups.length > 0 && (
        <form action={addSlot} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5`}>
          <Field label="Groupe">
            <select name="groupId" className={inputCls} required>
              {data.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </Field>
          <Field label="Jour">
            <select name="weekday" className={inputCls} defaultValue="0">
              {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
          </Field>
          <Field label="Début"><input name="start" type="time" required className={inputCls} /></Field>
          <Field label="Fin"><input name="end" type="time" required className={inputCls} /></Field>
          <div className="flex items-end"><button className={`${btnCls} w-full`}>Ajouter le créneau</button></div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {WEEKDAYS.map((day, weekday) => {
          const daySlots = data.slots
            .filter((s) => s.weekday === weekday)
            .sort((a, b) => a.start.localeCompare(b.start));
          return (
            <section key={day} className={cardCls} aria-label={day}>
              <h2 className="font-display text-lg font-bold text-teal-deep">{day}</h2>
              {daySlots.length === 0 ? (
                <p className="mt-2 text-sm text-ink/55">Aucun cours.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {daySlots.map((s) => {
                    const g = groupOf(s.groupId);
                    return (
                      <li key={s.id} className="rounded-xl bg-paper px-3.5 py-2.5 text-sm">
                        <p className="font-semibold">{s.start}–{s.end} · {g?.name ?? "Groupe supprimé"}</p>
                        <p className="text-ink/65">
                          {g ? `${g.language} ${g.level}${g.room ? ` · ${g.room}` : ""}` : ""}
                        </p>
                        {isAdmin && (
                          <form action={deleteSlot}>
                            <input type="hidden" name="id" value={s.id} />
                            <button className="mt-1 text-xs text-clay hover:underline">Retirer</button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
