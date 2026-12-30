import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForms";
import { linkCls } from "@/components/ui";

export default function InscriptionPage() {
  return (
    <AuthShell
      title="Créer mon centre"
      sub="Vous devenez admin du centre : vitrine publique, demandes des visiteurs et back-office complet, données isolées des autres centres. Projet étudiant gratuit, sans carte bancaire."
      points={[
        { icon: "compass", text: "Manara oriente vos futurs élèves avec un test de niveau expliqué." },
        { icon: "mic", text: "Sawtna reçoit les réservations de séance d'essai à la voix ou par écrit." },
        { icon: "wallet", text: "Kalima suit élèves, présence et paiements en dirhams, reçus compris." },
      ]}
      footer={(
        <p className="text-ink-soft">
          Déjà inscrit ?{" "}
          <Link href="/connexion" className={linkCls}>Se connecter</Link>
        </p>
      )}>
      <RegisterForm />
    </AuthShell>
  );
}
