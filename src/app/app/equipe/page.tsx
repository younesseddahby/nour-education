import Link from "next/link";
import {
  Avatar, btnCls, btnGhostCls, cardCls, Field, fmtDate, Icon, inputCls,
  PageTitle, Pill, SectionTitle,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { addTeamMember } from "../actions";

export const dynamic = "force-dynamic";

export default async function EquipePage({
  searchParams,
}: { searchParams: Promise<{ erreur?: string }> }) {
  const { user, centre } = await requireAdmin();
  const { erreur } = await searchParams;
  const users = (await getRepo().listUsers(centre.id))
    .filter((u) => u.role !== "eleve"); // les comptes élèves vivent dans Étudiants
  return (
    <div>
      <PageTitle title="Équipe & rôles"
        sub="Admin : tout le back-office. Enseignant : tableau de bord, étudiants, groupes, emploi du temps et présence — pas les paiements ni les demandes."
        action={(
          <Link href="/app/parametres" className={btnGhostCls}>
            <Icon name="settings" className="h-4 w-4" /> Mes paramètres
          </Link>
        )} />

      {erreur && (
        <p role="alert" className="mb-4 flex items-center gap-2 rounded-2xl bg-rose-soft px-4 py-3 text-sm font-medium text-rose-deep">
          <Icon name="alert" className="h-4 w-4" />
          {erreur === "email-pris"
            ? "Un compte existe déjà avec cet e-mail."
            : "Vérifiez les champs (mot de passe de 8 caractères minimum)."}
        </p>
      )}

      <form action={addTeamMember} className={`${cardCls} mb-6`}>
        <SectionTitle icon="plus" tone="violet"
          sub="Le compte enseignant donne accès au back-office limité (sans paiements ni demandes).">
          Créer un compte enseignant
        </SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Nom de l'enseignant">
            <input name="name" required minLength={2} className={inputCls}
              placeholder="Ex. Yasmine Alaoui" />
          </Field>
          <Field label="E-mail de connexion">
            <input name="email" type="email" required className={inputCls}
              placeholder="prof@exemple.ma" />
          </Field>
          <Field label="Mot de passe initial (8+ caractères)">
            <input name="password" type="password" required minLength={8}
              className={inputCls} autoComplete="new-password" />
          </Field>
          <div className="flex items-end">
            <button className={`${btnCls} w-full`}>
              <Icon name="team" className="h-4 w-4" /> Créer le compte
            </button>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
          <Icon name="key" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Communiquez ce mot de passe initial à l&apos;enseignant en
          personne ; il pourra le changer et générer ses codes de
          récupération dans Paramètres.
        </p>
      </form>

      <section className={cardCls} aria-label="Membres de l'équipe">
        <SectionTitle icon="team" tone="royal">
          Membres de l&apos;équipe ({users.length})
        </SectionTitle>
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3.5 py-3.5">
              <Avatar name={u.name} tone={u.role === "admin" ? "royal" : "violet"} />
              <div className="min-w-44 flex-1">
                <p className="font-semibold text-ink">
                  {u.name}
                  {u.id === user.id && (
                    <span className="ml-2 text-xs font-medium text-muted">(vous)</span>
                  )}
                </p>
                <p className="text-sm text-muted">{u.email}</p>
              </div>
              <span className="text-xs text-muted">
                Depuis le {fmtDate(u.createdAt)}
              </span>
              <Pill tone={u.role === "admin" ? "royal" : "violet"}>
                {u.role === "admin" ? "Admin du centre" : "Enseignant"}
              </Pill>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
          <p className="rounded-2xl bg-royal-soft px-4 py-3 text-royal-deep">
            <strong>Admin</strong> — demandes, paiements, équipe,
            exports et tout le reste du back-office.
          </p>
          <p className="rounded-2xl bg-violet-soft px-4 py-3 text-violet-deep">
            <strong>Enseignant</strong> — tableau de bord (sans
            paiements), étudiants, groupes, emploi du temps, présence.
          </p>
        </div>
      </section>
    </div>
  );
}
