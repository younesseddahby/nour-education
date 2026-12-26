import Link from "next/link";
import { DemoButton } from "@/components/LogoutButton";
import { ensureDemo, getRepo } from "@/lib/db";

export const dynamic = "force-dynamic";

const MODULES = [
  {
    name: "Manara — orientation & test de niveau",
    text: "8 questions adaptées à la matière et au niveau (banque de 50), score pondéré, correction expliquée et recommandation de programme avec ses raisons, règle par règle. Chaque test crée un lead qualifié dans le back-office.",
  },
  {
    name: "Sawtna — réservation vocale",
    text: "« Je veux un cours d'anglais jeudi à 14h » : une phrase remplit plusieurs champs, corrections à tout moment, repli texte si le micro n'est pas disponible. La demande arrive directement dans le back-office.",
  },
  {
    name: "Kalima — back-office du centre",
    text: "Étudiants, enseignants, groupes A1–C1, emploi du temps hebdomadaire, présence, paiements saisis par le centre, alertes calculées (groupes presque pleins, absences répétées, retards, conflits) et conversion lead → étudiant en un clic.",
  },
];

export default async function HomePage() {
  await ensureDemo();
  const centres = await getRepo().listCentres();
  return (
    <div className="space-y-12">
      <section className="grid gap-8 md:grid-cols-[1.4fr_1fr] items-center">
        <div>
          <h1 className="font-display text-4xl md:text-5xl font-bold leading-tight">
            Le centre d'enseignement qui répond, oriente et s'organise —{" "}
            <span className="text-teal">dans une seule plateforme</span>.
          </h1>
          <p className="mt-4 text-lg text-ink/80">
            Vitrine publique par centre, test de niveau expliqué, réservation
            vocale en français (darija translittérée comprise) et gestion
            complète. Chaque centre inscrit a ses données isolées : un admin
            ne voit jamais les données d'un autre centre.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <DemoButton className="rounded-full bg-teal-deep px-6 py-3 font-semibold text-white hover:bg-teal" />
            <Link href="/inscription" className="rounded-full border-2 border-teal-deep px-6 py-3 font-semibold text-teal-deep hover:bg-teal-soft">
              Créer mon centre
            </Link>
          </div>
          <p className="mt-3 text-sm text-ink/60">
            La démo utilise un centre 100 % fictif, clairement étiqueté,
            jamais mélangé aux données réelles.
          </p>
        </div>
        <div className="zellige rounded-3xl p-6 text-white shadow-lg" aria-label="Parcours visiteur">
          <h2 className="font-display text-xl font-bold text-saffron">Le parcours, de bout en bout</h2>
          <ol className="mt-4 space-y-3 text-sm">
            <li><strong>1.</strong> Un parent passe le test de niveau ou réserve par la voix, sans compte.</li>
            <li><strong>2.</strong> La demande qualifiée (score, recommandation ou créneau) apparaît dans le back-office du centre.</li>
            <li><strong>3.</strong> L'admin contacte, puis convertit en étudiant inscrit en un clic, dans le bon groupe.</li>
            <li><strong>4.</strong> Présence, paiements et alertes prennent le relais au quotidien.</li>
          </ol>
        </div>
      </section>

      <section aria-labelledby="modules">
        <h2 id="modules" className="font-display text-3xl font-bold">Trois modules, une base partagée</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {MODULES.map((m) => (
            <article key={m.name} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-teal-deep">{m.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/80">{m.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="centres">
        <h2 id="centres" className="font-display text-3xl font-bold">Centres sur la plateforme</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {centres.map((c) => (
            <li key={c.id} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
              <Link href={`/centre/${c.slug}`} className="font-display text-lg font-bold text-teal-deep hover:underline">
                {c.name}
              </Link>
              {c.isDemo && (
                <span className="ml-2 rounded-full bg-saffron-soft px-2 py-0.5 text-xs font-semibold text-clay">
                  données fictives
                </span>
              )}
              <p className="mt-1 text-sm text-ink/70">{c.city || "—"}</p>
              <p className="mt-2 text-sm text-ink/80 line-clamp-3">{c.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
