import Link from "next/link";
import { notFound } from "next/navigation";
import { InscriptionForm } from "@/components/InscriptionForm";
import { cardCls, Icon, Pill } from "@/components/ui";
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/centre/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:text-royal-deep hover:underline">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> {centre.name}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-royal text-white">
            <Icon name="send" />
          </span>
          <h1 className="text-3xl font-black tracking-tight text-ink">
            Demande d&apos;inscription
          </h1>
        </div>
        <p className="mt-3 leading-relaxed text-ink-soft">
          Remplissez ce formulaire : {centre.name} reçoit votre demande,
          vous recontacte, puis inscrit l&apos;élève dans le groupe adapté.
        </p>
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Pill tone="royal">Une minute, sans compte</Pill>
          <Pill tone="emerald">Aucun paiement en ligne</Pill>
          {centre.isDemo && <Pill tone="amber">Centre fictif de démonstration : données inventées</Pill>}
        </p>
      </div>
      <div className={`${cardCls} p-6 sm:p-8`}>
        <InscriptionForm slug={slug} centreName={centre.name} />
      </div>
    </div>
  );
}
