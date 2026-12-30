import {
  Avatar, btnCls, CapacityBar, cardCls, Empty, Field, fmtDH, Icon,
  inputCls, PageTitle, Pill, SectionTitle, toneFor,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { LEVELS, WEEKDAYS } from "@/lib/domain/kalima";
import type { Group } from "@/lib/domain/types";
import { requireUser } from "@/lib/session";
import { addGroup, deleteGroup } from "../actions";

export const dynamic = "force-dynamic";

export default async function GroupesPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const isAdmin = user.role === "admin";
  const teacherName = (id: string | null) =>
    data.teachers.find((t) => t.id === id)?.name ?? null;

  return (
    <div>
      <PageTitle title="Groupes"
        sub="Niveaux A1 à C1, capacité, remplissage et tarif mensuel — la couleur de la barre dit l'état de remplissage." />

      {isAdmin && (
        <form action={addGroup} className={`${cardCls} mb-6`}>
          <SectionTitle icon="plus" tone="aqua"
            sub="Le tarif mensuel sert à générer les mensualités en un clic depuis Paiements.">
            Créer un groupe
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Nom du groupe">
              <input name="name" required minLength={2} className={inputCls}
                placeholder="Anglais B1 · Soir" />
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
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Salle">
              <input name="room" className={inputCls} placeholder="Salle Atlas" />
            </Field>
            <Field label="Capacité (places)">
              <input name="capacity" type="number" min={1} max={200}
                defaultValue={12} required className={inputCls} />
            </Field>
            <Field label="Tarif mensuel (DH)"
              hint="Laisser vide si le tarif n'est pas encore fixé.">
              <input name="monthlyFee" type="number" min={0} step="0.01"
                inputMode="decimal" className={inputCls} placeholder="Ex. 300" />
            </Field>
            <div className="flex items-end">
              <button className={`${btnCls} w-full`}>
                <Icon name="plus" className="h-4 w-4" /> Créer le groupe
              </button>
            </div>
          </div>
        </form>
      )}

      {data.groups.length === 0 ? (
        <Empty icon="groups"
          text="Aucun groupe pour l'instant. Créez le premier ci-dessus, puis ajoutez ses créneaux dans l'emploi du temps." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.groups.map((g: Group) => {
            const enrolled = data.students.filter((s) => s.groupId === g.id).length;
            const slots = data.slots
              .filter((s) => s.groupId === g.id)
              .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
            const teacher = teacherName(g.teacherId);
            const fee = (g as Group & { monthlyFee?: number | null }).monthlyFee;
            return (
              <li key={g.id} className={`${cardCls} flex flex-col`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill tone={toneFor(g.language)}>{g.language}</Pill>
                  <Pill tone="violet">Niveau {g.level}</Pill>
                  {enrolled >= g.capacity && <Pill tone="rose">Complet</Pill>}
                </div>
                <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">{g.name}</h2>

                <div className="mt-2.5 space-y-1.5 text-sm text-muted">
                  <p className="flex items-center gap-2">
                    {teacher
                      ? <><Avatar name={teacher} tone="violet" /><span className="font-medium text-ink-soft">{teacher}</span></>
                      : <><Icon name="teacher" className="h-4 w-4" /> Enseignant à confirmer</>}
                  </p>
                  {g.room && (
                    <p className="flex items-center gap-2">
                      <Icon name="pin" className="h-4 w-4" /> {g.room}
                    </p>
                  )}
                  <p className="flex items-start gap-2">
                    <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0" />
                    {slots.length > 0
                      ? slots.map((s) => `${WEEKDAYS[s.weekday]} ${s.start}–${s.end}`).join(" · ")
                      : "Sans créneau — à ajouter dans l'emploi du temps"}
                  </p>
                </div>

                <p className="mt-3.5 flex items-center gap-2 text-sm">
                  <Icon name="wallet" className="h-4 w-4 text-emerald" />
                  {fee !== null && fee !== undefined && fee > 0
                    ? <span><strong className="text-ink">{fmtDH(fee)}</strong>
                        <span className="text-muted"> / mois</span></span>
                    : <span className="text-muted">Tarif mensuel non défini</span>}
                </p>

                <div className="mt-4 flex-1 border-t border-line pt-3.5">
                  <CapacityBar enrolled={enrolled} capacity={g.capacity} />
                </div>

                {isAdmin && (
                  <form action={deleteGroup} className="mt-3">
                    <input type="hidden" name="id" value={g.id} />
                    <button className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-rose-soft hover:text-rose-deep">
                      Supprimer le groupe
                    </button>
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
