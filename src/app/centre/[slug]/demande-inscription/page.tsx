import Link from "next/link";
import { notFound } from "next/navigation";
import { InscriptionForm } from "@/components/InscriptionForm";
import { ensureDemo, getRepo } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DemandeInscriptionPage({
  params,
}: { params: Promise<{ slug: string }> }) {
  await ensureDemo();
  const { slug } = await params;
  const centre = await getRepo().findCentreBySlug(slug);
  if (!centre) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/centre/${slug}`} className="text-sm font-semibold text-teal hover:underline">
        ← {centre.name}
      </Link>
      <h1 className="font-display mt-3 text-4xl font-bold">Demande d&apos;inscription</h1>
      <p className="mt-2 text-ink/75">
        Remplissez ce formulaire : {centre.name} reçoit votre demande,
        vous recontacte, puis inscrit l&apos;élève dans le groupe adapté.
        {centre.isDemo && " Centre fictif de démonstration : données inventées."}
      </p>
      <div className="mt-6 rounded-3xl border border-teal-deep/15 bg-white p-6 shadow-sm sm:p-8">
        <InscriptionForm slug={slug} centreName={centre.name} />
      </div>
    </div>
  );
}
