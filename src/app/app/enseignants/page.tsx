import { btnCls, cardCls, Empty, Field, inputCls, PageTitle } from "@/components/ui";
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
      <PageTitle title="Enseignants" sub={`${data.teachers.length} enseignant(s).`} />
      {isAdmin && (
        <form action={addTeacher} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
          <Field label="Nom"><input name="name" required minLength={2} className={inputCls} /></Field>
          <Field label="Langues / matières (virgules)">
            <input name="languages" className={inputCls} placeholder="Anglais, Français" />
          </Field>
          <Field label="E-mail (optionnel)"><input name="email" type="email" className={inputCls} /></Field>
          <div className="flex items-end"><button className={`${btnCls} w-full`}>Ajouter</button></div>
        </form>
      )}
      {data.teachers.length === 0 ? (
        <Empty text="Aucun enseignant pour l'instant." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.teachers.map((t) => {
            const groups = data.groups.filter((g) => g.teacherId === t.id);
            return (
              <li key={t.id} className={cardCls}>
                <h2 className="font-display text-lg font-bold text-teal-deep">{t.name}</h2>
                <p className="mt-1 text-sm text-ink/75">{t.languages.join(", ") || "—"}</p>
                <p className="mt-2 text-sm">
                  {groups.length > 0 ? groups.map((g) => g.name).join(" · ") : "Aucun groupe"}
                </p>
                {isAdmin && (
                  <form action={deleteTeacher} className="mt-3">
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-sm text-clay hover:underline">Supprimer</button>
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
