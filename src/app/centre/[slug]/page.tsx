import Link from "next/link";
import { notFound } from "next/navigation";
import { ensureDemo, getRepo } from "@/lib/db";
import { fillRate, WEEKDAYS } from "@/lib/domain/kalima";

export const dynamic = "force-dynamic";

export default async function CentrePage({
  params,
}: { params: Promise<{ slug: string }> }) {
  await ensureDemo();
  const { slug } = await params;
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(slug);
  if (!centre) notFound();
  const data = await repo.getCentreData(centre.id);
  const teacherName = (id: string | null) =>
    data.teachers.find((t) => t.id === id)?.name ?? "À confirmer";

  return (
    <div className="space-y-10">
      <section className="zellige rounded-3xl p-8 text-white">
        <h1 className="font-display text-4xl font-bold">{centre.name}</h1>
        {centre.isDemo && (
          <p className="mt-2 inline-block rounded-full bg-saffron px-3 py-1 text-xs font-bold text-ink">
            Centre fictif de démonstration — données inventées
          </p>
        )}
        <p className="mt-3 max-w-2xl text-white/90">{centre.description}</p>
        <p className="mt-1 text-sm text-white/75">{centre.city}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/centre/${slug}/test`}
            className="rounded-full bg-saffron px-6 py-3 font-semibold text-ink hover:brightness-110">
            Passer le test de niveau (gratuit)
          </Link>
          <Link href={`/centre/${slug}/reservation`}
            className="rounded-full border-2 border-white px-6 py-3 font-semibold hover:bg-white/10">
            Réserver une séance d'essai — à la voix
          </Link>
          <Link href={`/centre/${slug}/demande-inscription`}
            className="rounded-full border-2 border-saffron px-6 py-3 font-semibold text-saffron hover:bg-white/10">
            Demande d'inscription
          </Link>
        </div>
      </section>

      <section aria-labelledby="groupes">
        <h2 id="groupes" className="font-display text-3xl font-bold">Nos groupes</h2>
        {data.groups.length === 0 ? (
          <p className="mt-3 text-ink/70">Les groupes seront annoncés bientôt.</p>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.groups.map((g) => {
              const enrolled = data.students.filter((s) => s.groupId === g.id).length;
              const slots = data.slots.filter((s) => s.groupId === g.id);
              return (
                <li key={g.id} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
                  <h3 className="font-display text-lg font-bold text-teal-deep">{g.name}</h3>
                  <p className="mt-1 text-sm text-ink/75">
                    {g.language} · niveau {g.level} · {teacherName(g.teacherId)}
                    {g.room ? ` · ${g.room}` : ""}
                  </p>
                  <p className="mt-2 text-sm">
                    {slots.length > 0
                      ? slots.map((s) => `${WEEKDAYS[s.weekday]} ${s.start}–${s.end}`).join(" · ")
                      : "Horaires à confirmer"}
                  </p>
                  <div className="mt-3" aria-label={`Remplissage ${enrolled} sur ${g.capacity}`}>
                    <div className="h-2 rounded-full bg-teal-soft">
                      <div className="h-2 rounded-full bg-teal"
                        style={{ width: `${Math.min(100, fillRate(data, g) * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-ink/60">
                      {enrolled}/{g.capacity} places
                      {enrolled >= g.capacity ? " — complet" : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <article className="rounded-2xl bg-saffron-soft p-6">
          <h2 className="font-display text-2xl font-bold">Orientation & test de niveau</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Mathématiques, français, physique-chimie ou anglais : 8 questions
            adaptées, correction expliquée et programme recommandé avec ses
            raisons. Le centre reçoit votre résultat et vous recontacte.
          </p>
          <Link href={`/centre/${slug}/test`} className="mt-4 inline-block font-semibold text-teal-deep underline">
            Commencer le test →
          </Link>
        </article>
        <article className="rounded-2xl bg-teal-soft p-6">
          <h2 className="font-display text-2xl font-bold">Réservation à la voix</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Dites simplement « je veux un cours d'anglais jeudi à 14h ».
            Sawtna comprend, corrige avec vous et transmet la demande au
            centre. Repli texte toujours disponible.
          </p>
          <Link href={`/centre/${slug}/reservation`} className="mt-4 inline-block font-semibold text-teal-deep underline">
            Réserver →
          </Link>
        </article>
        <article className="rounded-2xl border border-teal-deep/15 bg-white p-6 shadow-sm">
          <h2 className="font-display text-2xl font-bold">Inscrire un élève</h2>
          <p className="mt-2 text-sm leading-relaxed">
            Envoyez une demande d'inscription en une minute : le centre
            vous recontacte, confirme le groupe et crée le compte élève
            pour suivre séances, présence et paiements.
          </p>
          <Link href={`/centre/${slug}/demande-inscription`} className="mt-4 inline-block font-semibold text-teal-deep underline">
            Demande d'inscription →
          </Link>
        </article>
      </section>
    </div>
  );
}
