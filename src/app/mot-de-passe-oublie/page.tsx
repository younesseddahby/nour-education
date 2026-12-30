import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { ResetPasswordForm } from "@/components/AuthForms";
import { linkCls } from "@/components/ui";

export default function MotDePasseOubliePage() {
  return (
    <AuthShell
      title="Mot de passe oublié"
      sub="Utilisez un de vos codes de récupération — remis à la création du centre, ou régénérés dans Paramètres — pour définir un nouveau mot de passe."
      points={[
        { icon: "key", text: "Chaque code de récupération ne sert qu'une seule fois." },
        { icon: "shield", text: "La réponse reste générique : elle ne révèle jamais si un compte existe." },
        { icon: "settings", text: "Une fois reconnecté, régénérez vos codes dans Paramètres." },
      ]}
      footer={(
        <p className="text-ink-soft">
          Vous vous souvenez de votre mot de passe ?{" "}
          <Link href="/connexion" className={linkCls}>Se connecter</Link>
        </p>
      )}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
