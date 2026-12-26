import Link from "next/link";
import { notFound } from "next/navigation";
import { TestClient } from "@/components/TestClient";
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
        <Link href={`/centre/${slug}`} className="text-sm font-semibold text-teal hover:underline">
          ← {centre.name}
        </Link>
        <h1 className="font-display mt-2 text-4xl font-bold">Test de niveau & orientation</h1>
        <p className="mt-2 text-ink/75">
          8 questions adaptées, correction expliquée, programme recommandé
          avec ses raisons. Sans compte ; le centre reçoit le résultat.
          {centre.isDemo && " Centre fictif de démonstration."}
        </p>
      </div>
      <TestClient slug={slug} centreName={centre.name} />
    </div>
  );
}
