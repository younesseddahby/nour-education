import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingClient } from "@/components/BookingClient";
import { ensureDemo, getRepo } from "@/lib/db";
import { bookedSlots } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function ReservationPage({
  params,
}: { params: Promise<{ slug: string }> }) {
  await ensureDemo();
  const { slug } = await params;
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(slug);
  if (!centre) notFound();
  const booked = [...(await bookedSlots(repo, centre.id))];
  return (
    <div className="space-y-6">
      <div>
        <Link href={`/centre/${slug}`} className="text-sm font-semibold text-teal hover:underline">
          ← {centre.name}
        </Link>
        <h1 className="font-display mt-2 text-4xl font-bold">Réserver une séance d'essai</h1>
        <p className="mt-2 text-ink/75">
          Parlez ou écrivez : Sawtna remplit la demande avec vous, corrige
          à tout moment, puis la transmet au centre. Sans compte.
          {centre.isDemo && " Centre fictif de démonstration."}
        </p>
      </div>
      <BookingClient slug={slug} centreName={centre.name}
        isDemo={centre.isDemo} booked={booked} />
    </div>
  );
}
