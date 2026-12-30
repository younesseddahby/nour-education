import Link from "next/link";
import { notFound } from "next/navigation";
import { TestClient } from "@/components/TestClient";
import { Icon, Pill } from "@/components/ui";
import { ensureDemo, getRepo } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TestPage({
  params,
}: { params: Promise<{ slug: string }> }) {
  await ensureDemo();
  const { slug } = await params;
  const centre = await getRepo().findCentreBySlug(slug);
  if (!centre) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/centre/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:text-royal-deep hover:underline">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> {centre.name}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet text-white">
            <Icon name="compass" />
          </span>
          <h1 className="text-3xl font-black tracking-tight text-ink">
            Test de niveau &amp; orientation
          </h1>
        </div>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
          8 questions adaptées, correction expliquée, programme recommandé
          avec ses raisons. Sans compte ; le centre reçoit le résultat.
        </p>
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Pill tone="violet">Manara · orientation</Pill>
          <Pill tone="emerald">Gratuit, sans compte</Pill>
          {centre.isDemo && <Pill tone="amber">Centre fictif de démonstration</Pill>}
        </p>
      </div>
      <TestClient slug={slug} centreName={centre.name} />
    </div>
  );
}
