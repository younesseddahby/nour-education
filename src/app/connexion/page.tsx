import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";
import { linkCls } from "@/components/ui";

export default function ConnexionPage() {
  return (
    <AuthShell
      title="Connexion"
      sub="Admin, enseignant ou élève d'un centre : le même formulaire, chacun arrive dans son espace. Les parents et visiteurs n'ont pas besoin de compte pour le test de niveau, la réservation et la demande d'inscription."
      points={[
        { icon: "dashboard", text: "Back-office complet : demandes, élèves, groupes, présence et paiements suivis." },
        { icon: "shield", text: "Données isolées par centre — jamais visibles par un autre centre." },
        { icon: "key", text: "Mot de passe oublié ? Vos codes de récupération vous reconnectent." },
      ]}
      footer={(
        <p className="text-ink-soft">
          Pas encore de centre ?{" "}
          <Link href="/inscription" className={linkCls}>Créer mon centre</Link>
        </p>
      )}>
      <LoginForm />
    </AuthShell>
  );
}
