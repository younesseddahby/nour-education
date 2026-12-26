import { btnCls, cardCls, Field, inputCls, PageTitle } from "@/components/ui";
import { getRepo } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { addTeamMember } from "../actions";

export const dynamic = "force-dynamic";

export default async function EquipePage({
  searchParams,
}: { searchParams: Promise<{ erreur?: string }> }) {
  const { centre } = await requireAdmin();
  const { erreur } = await searchParams;
  const users = (await getRepo().listUsers(centre.id))
    .filter((u) => u.role !== "eleve"); // les comptes élèves vivent dans Étudiants
  return (
    <div>
      <PageTitle title="Équipe & rôles"
        sub="Admin : tout le back-office. Enseignant : tableau de bord, étudiants, groupes, emploi du temps et présence — pas les paiements ni les demandes." />
      {erreur && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {erreur === "email-pris"
            ? "Un compte existe déjà avec cet e-mail."
            : "Vérifiez les champs (mot de passe de 8 caractères minimum)."}
        </p>
      )}
      <form action={addTeamMember} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}>
        <Field label="Nom de l'enseignant">
          <input name="name" required minLength={2} className={inputCls} />
        </Field>
        <Field label="E-mail de connexion">
          <input name="email" type="email" required className={inputCls} />
        </Field>
        <Field label="Mot de passe initial (8+ caractères)">
          <input name="password" type="password" required minLength={8} className={inputCls} />
        </Field>
        <div className="flex items-end">
          <button className={`${btnCls} w-full`}>Créer le compte enseignant</button>
        </div>
        <p className="text-xs text-ink/60 sm:col-span-2 lg:col-span-4">
          Communiquez ce mot de passe initial à l'enseignant en personne.
        </p>
      </form>
      <ul className="space-y-3">
        {users.map((u) => (
          <li key={u.id} className={`${cardCls} flex flex-wrap items-center gap-3`}>
            <span className="font-display text-lg font-bold text-teal-deep">{u.name}</span>
            <span className="text-sm text-ink/70">{u.email}</span>
            <span className={`ml-auto rounded-full px-3 py-0.5 text-xs font-semibold ${
              u.role === "admin" ? "bg-saffron-soft" : "bg-teal-soft text-teal-deep"}`}>
              {u.role === "admin" ? "Admin du centre" : "Enseignant"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
