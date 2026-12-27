import Link from "next/link";
import { LoginForm } from "@/components/AuthForms";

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
      <p className="mt-6 text-sm">
        Pas encore de centre ?{" "}
        <Link href="/inscription" className="font-semibold text-teal hover:underline">
          Créer mon centre
        </Link>
      </p>
    </div>
  );
}
