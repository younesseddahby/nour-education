import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingClient } from "@/components/BookingClient";
import { Icon, Pill } from "@/components/ui";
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
        <Link href={`/centre/${slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal hover:text-royal-deep hover:underline">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> {centre.name}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-aqua text-white">
            <Icon name="mic" />
          </span>
          <h1 className="text-3xl font-black tracking-tight text-ink">
            Réserver une séance d&apos;essai
          </h1>
        </div>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
          Parlez ou écrivez : Sawtna remplit la demande avec vous, corrige
          à tout moment, puis la transmet au centre. Sans compte.
        </p>
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Pill tone="aqua">Sawtna · réservation vocale</Pill>
          <Pill tone="emerald">Gratuit, sans compte</Pill>
          {centre.isDemo && <Pill tone="amber">Centre fictif de démonstration</Pill>}
        </p>
      </div>
      <BookingClient slug={slug} centreName={centre.name}
        isDemo={centre.isDemo} booked={booked} />
    </div>
  );
}
