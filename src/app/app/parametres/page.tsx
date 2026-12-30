import { SettingsSections } from "@/components/SettingsClient";
import { Avatar, cardCls, PageTitle, Pill } from "@/components/ui";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Paramètres du compte, pour tout le personnel (admin et enseignants). */
export default async function ParametresPage() {
  const { user, centre } = await requireUser();
  const isAdmin = user.role === "admin";
  return (
    <div>
      <PageTitle title="Paramètres"
        sub="Votre compte personnel : mot de passe et codes de récupération." />

      <section className={`${cardCls} mb-5 flex flex-wrap items-center gap-4`}
        aria-label="Votre compte">
        <Avatar name={user.name} tone={isAdmin ? "royal" : "violet"} />
        <div className="min-w-44 flex-1">
          <p className="font-bold tracking-tight text-ink">{user.name}</p>
          <p className="text-sm text-muted">{user.email}</p>
        </div>
        <Pill tone={isAdmin ? "royal" : "violet"}>
          {isAdmin ? "Admin du centre" : "Enseignant"}
        </Pill>
        <Pill tone="neutral">{centre.name}</Pill>
      </section>

      <SettingsSections />
    </div>
  );
}
