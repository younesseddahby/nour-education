import {
  Avatar, btnCls, cardCls, Empty, Field, Icon, inputCls, PageTitle,
  Pill, SectionTitle, toneFor,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { addTeacher, deleteTeacher } from "../actions";

export const dynamic = "force-dynamic";

export default async function EnseignantsPage() {
  const { user, centre } = await requireUser();
  const data = await getRepo().getCentreData(centre.id);
  const isAdmin = user.role === "admin";
  return (
    <div>
      <PageTitle title="Enseignants"
        sub={`${data.teachers.length} enseignant(s) dans votre centre.`} />

      {isAdmin && (
        <form action={addTeacher} className={`${cardCls} mb-6`}>
          <SectionTitle icon="plus" tone="violet"
            sub="La fiche enseignant sert aux groupes et à l'emploi du temps. Le compte de connexion se crée dans Équipe & rôles.">
            Ajouter un enseignant
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Nom">
              <input name="name" required minLength={2} className={inputCls}
                placeholder="Ex. Yasmine Alaoui" />
            </Field>
            <Field label="Langues / matières (virgules)">
              <input name="languages" className={inputCls} placeholder="Anglais, Français" />
            </Field>
            <Field label="E-mail (optionnel)">
              <input name="email" type="email" className={inputCls}
                placeholder="prof@exemple.ma" />
            </Field>
            <div className="flex items-end">
              <button className={`${btnCls} w-full`}>
                <Icon name="plus" className="h-4 w-4" /> Ajouter
              </button>
            </div>
          </div>
        </form>
      )}

      {data.teachers.length === 0 ? (
        <Empty icon="teacher"
          text="Aucun enseignant pour l'instant. Ajoutez le premier ci-dessus, puis affectez-le à un groupe." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.teachers.map((t) => {
            const groups = data.groups.filter((g) => g.teacherId === t.id);
            const students = data.students.filter(
              (s) => groups.some((g) => g.id === s.groupId),
            ).length;
            return (
              <li key={t.id} className={`${cardCls} flex flex-col`}>
                <div className="flex items-center gap-3">
                  <Avatar name={t.name} tone="violet" />
                  <div className="min-w-0">
                    <h2 className="truncate font-bold tracking-tight text-ink">{t.name}</h2>
                    {t.email && (
                      <a href={`mailto:${t.email}`}
                        className="block truncate text-xs text-muted hover:text-royal hover:underline">
                        {t.email}
                      </a>
                    )}
                  </div>
                </div>
                <p className="mt-3.5 flex flex-wrap gap-1.5">
                  {t.languages.length > 0
                    ? t.languages.map((l) => (
                        <Pill key={l} tone={toneFor(l)}>{l}</Pill>
                      ))
                    : <span className="text-sm text-muted">Matière à préciser</span>}
                </p>
                <div className="mt-4 flex-1 border-t border-line pt-3.5 text-sm">
                  {groups.length > 0 ? (
                    <>
                      <p className="flex flex-wrap gap-1.5">
                        {groups.map((g) => (
                          <Pill key={g.id} tone="neutral">{g.name}</Pill>
                        ))}
                      </p>
                      <p className="mt-2.5 text-xs text-muted">
                        {groups.length} groupe(s) · {students} élève(s)
                      </p>
                    </>
                  ) : (
                    <p className="text-muted">Aucun groupe pour l&apos;instant.</p>
                  )}
                </div>
                {isAdmin && (
                  <form action={deleteTeacher} className="mt-3">
                    <input type="hidden" name="id" value={t.id} />
                    <button className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition hover:bg-rose-soft hover:text-rose-deep">
                      Supprimer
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
