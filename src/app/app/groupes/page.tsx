import { btnCls, cardCls, Empty, Field, inputCls, PageTitle, pct } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { fillRate, LEVELS, WEEKDAYS } from "@/lib/domain/kalima";
import { requireUser } from "@/lib/session";
import { addGroup, deleteGroup } from "../actions";

export const dynamic = "force-dynamic";

export default async function GroupesPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const isAdmin = user.role === "admin";
  const teacherName = (id: string | null) =>
    data.teachers.find((t) => t.id === id)?.name ?? "À confirmer";
  return (
    <div>
      <PageTitle title="Groupes" sub="Niveaux A1 à C1, capacité et remplissage calculés." />
      {isAdmin && (
        <form action={addGroup} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3`}>
          <Field label="Nom du groupe">
            <input name="name" required minLength={2} className={inputCls} placeholder="Anglais B1 · Soir" />
          </Field>
          <Field label="Langue / matière">
            <input name="language" required className={inputCls} placeholder="Anglais" />
          </Field>
          <Field label="Niveau">
            <select name="level" className={inputCls} defaultValue="A1">
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Enseignant">
            <select name="teacherId" className={inputCls} defaultValue="">
              <option value="">À confirmer</option>
              {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Salle"><input name="room" className={inputCls} placeholder="Salle Atlas" /></Field>
          <Field label="Capacité">
            <input name="capacity" type="number" min={1} max={200} defaultValue={12} required className={inputCls} />
          </Field>
          <div><button className={btnCls}>Créer le groupe</button></div>
        </form>
      )}
      {data.groups.length === 0 ? (
        <Empty text="Aucun groupe pour l'instant. Créez le premier ci-dessus." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.groups.map((g) => {
            const enrolled = data.students.filter((s) => s.groupId === g.id).length;
            const slots = data.slots.filter((s) => s.groupId === g.id);
            return (
              <li key={g.id} className={cardCls}>
                <h2 className="font-display text-lg font-bold text-teal-deep">{g.name}</h2>
                <p className="mt-1 text-sm text-ink/75">
                  {g.language} · {g.level} · {teacherName(g.teacherId)}
                  {g.room ? ` · ${g.room}` : ""}
                </p>
                <p className="mt-1 text-sm">
                  {slots.length > 0
                    ? slots.map((s) => `${WEEKDAYS[s.weekday]} ${s.start}–${s.end}`).join(" · ")
                    : "Sans créneau"}
                </p>
                <div className="mt-3 h-2 rounded-full bg-teal-soft" aria-hidden="true">
                  <div className="h-2 rounded-full bg-teal"
                    style={{ width: `${Math.min(100, fillRate(data, g) * 100)}%` }} />
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  {enrolled}/{g.capacity} places ({pct(fillRate(data, g))})
                </p>
                {isAdmin && (
                  <form action={deleteGroup} className="mt-3">
                    <input type="hidden" name="id" value={g.id} />
                    <button className="text-sm text-clay hover:underline">Supprimer le groupe</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
