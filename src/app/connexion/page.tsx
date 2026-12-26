import Link from "next/link";
import { LoginForm } from "@/components/AuthForms";
import { DemoStudentButton } from "@/components/LogoutButton";

export default function ConnexionPage() {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-teal-deep/15 bg-white p-8 shadow-sm">
      <h1 className="font-display text-3xl font-bold">Connexion</h1>
      <p className="mt-2 text-sm text-ink/70">
        Admin, enseignant ou élève d'un centre : le même formulaire,
        chacun arrive dans son espace. Les parents et visiteurs n'ont
        pas besoin de compte pour le test de niveau, la réservation et
        la demande d'inscription.
      </p>
      <div className="mt-6"><LoginForm /></div>
      <div className="mt-4 rounded-2xl bg-saffron-soft p-4 text-sm">
        <p className="font-semibold">Curieux de l'espace élève ?</p>
        <p className="mt-1 text-ink/75">
          Compte élève fictif de démonstration :
          eleve@plateforme-education.local / demo-eleve-2026
        </p>
        <DemoStudentButton className="mt-3 w-full rounded-full border-2 border-saffron bg-white py-2.5 font-semibold text-ink hover:bg-saffron-soft" />
      </div>
      <p className="mt-6 text-sm">
        Pas encore de centre ?{" "}
        <Link href="/inscription" className="font-semibold text-teal hover:underline">
          Créer mon centre
        </Link>
      </p>
    </div>
  );
}
