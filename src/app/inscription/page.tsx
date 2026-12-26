import Link from "next/link";
import { RegisterForm } from "@/components/AuthForms";

export default function InscriptionPage() {
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-teal-deep/15 bg-white p-8 shadow-sm">
      <h1 className="font-display text-3xl font-bold">Créer mon centre</h1>
      <p className="mt-2 text-sm text-ink/70">
        Vous devenez admin du centre : vitrine publique, demandes des
        visiteurs et back-office complet, données isolées des autres centres.
      </p>
      <div className="mt-6"><RegisterForm /></div>
      <p className="mt-6 text-sm">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-semibold text-teal hover:underline">
          Se connecter
        </Link>
      </p>
    </div>
  );
}
