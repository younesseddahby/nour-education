import {
  btnCls, cardCls, Empty, Field, Icon, inputCls, PageTitle, Pill,
  SectionTitle, toneFor, type Tone,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { scheduleConflicts, WEEKDAYS } from "@/lib/domain/kalima";
import { requireUser } from "@/lib/session";
import { addSlot, deleteSlot } from "../actions";

export const dynamic = "force-dynamic";

const BAR: Record<Tone, string> = {
  royal: "bg-royal", emerald: "bg-emerald", amber: "bg-warn",
  rose: "bg-rose", violet: "bg-violet", aqua: "bg-aqua",
  neutral: "bg-ink-soft", ink: "bg-ink",
};

export default async function EmploiDuTempsPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const isAdmin = user.role === "admin";
  const conflicts = scheduleConflicts(data);
  const groupOf = (id: string) => data.groups.find((g) => g.id === id);
  const teacherName = (id: string | null | undefined) =>
    data.teachers.find((t) => t.id === id)?.name;
  // weekday domaine : 0 = lundi … 6 = dimanche.
  const todayIdx = (new Date().getDay() + 6) % 7;

  return (
    <div>
      <PageTitle title="Emploi du temps hebdomadaire"
        sub="Créneaux récurrents par groupe ; les conflits enseignant/salle sont détectés automatiquement. Le jour courant est surligné." />

      {conflicts.length > 0 && (
        <ul className="mb-5 space-y-2" aria-label="Conflits détectés">
          {conflicts.map((c, i) => (
            <li key={i}
              className="flex items-start gap-2.5 rounded-2xl bg-rose-soft px-4 py-3 text-sm text-rose-deep">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              <span><strong>Conflit :</strong> {c.message}</span>
            </li>
          ))}
        </ul>
      )}

      {isAdmin && data.groups.length > 0 && (
        <form action={addSlot} className={`${cardCls} mb-6`}>
          <SectionTitle icon="plus" tone="royal">
            Ajouter un créneau
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Groupe">
              <select name="groupId" className={inputCls} required>
                {data.groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Jour">
              <select name="weekday" className={inputCls} defaultValue={String(todayIdx)}>
                {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            </Field>
            <Field label="Début">
              <input name="start" type="time" required className={inputCls} />
            </Field>
            <Field label="Fin">
              <input name="end" type="time" required className={inputCls} />
            </Field>
            <div className="flex items-end">
              <button className={`${btnCls} w-full`}>
                <Icon name="plus" className="h-4 w-4" /> Ajouter le créneau
              </button>
            </div>
          </div>
        </form>
      )}

      {data.slots.length === 0 && (
        <div className="mb-5">
          <Empty icon="calendar"
            text={data.groups.length === 0
              ? "Créez d'abord un groupe, puis ajoutez ses créneaux ici."
              : "Aucun créneau pour l'instant. Ajoutez le premier ci-dessus."} />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {WEEKDAYS.map((day, weekday) => {
          const daySlots = data.slots
            .filter((s) => s.weekday === weekday)
            .sort((a, b) => a.start.localeCompare(b.start));
          const isToday = weekday === todayIdx;
          return (
            <section key={day} aria-label={day}
              className={`card rounded-2xl p-5 ${isToday ? "border-royal/60 ring-1 ring-royal/40" : ""}`}>
              <h2 className="flex items-center gap-2 font-bold tracking-tight text-ink">
                {day}
                {isToday && <Pill tone="royal">Aujourd&apos;hui</Pill>}
                <span className="ml-auto text-xs font-medium text-muted">
                  {daySlots.length} cours
                </span>
              </h2>
              {daySlots.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Aucun cours.</p>
              ) : (
                <ul className="mt-3.5 space-y-2.5">
                  {daySlots.map((s) => {
                    const g = groupOf(s.groupId);
                    const tone = g ? toneFor(g.language) : "neutral";
                    return (
                      <li key={s.id}
                        className="flex gap-3 rounded-xl border border-line bg-paper px-3.5 py-3 text-sm">
                        <span className={`w-1 shrink-0 rounded-full ${BAR[tone]}`}
                          aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink">
                            {s.start}–{s.end}
                            <span className="font-normal text-muted"> · </span>
                            {g?.name ?? "Groupe supprimé"}
                          </p>
                          {g && (
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-soft">
                              <Pill tone={tone}>{g.language} {g.level}</Pill>
                              {teacherName(g.teacherId) && <span>{teacherName(g.teacherId)}</span>}
                              {g.room && <span className="text-muted">{g.room}</span>}
                            </p>
                          )}
                          {isAdmin && (
                            <form action={deleteSlot}>
                              <input type="hidden" name="id" value={s.id} />
                              <button className="mt-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted transition hover:bg-rose-soft hover:text-rose-deep">
                                Retirer ce créneau
                              </button>
                            </form>
                          )}
                        </div>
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
