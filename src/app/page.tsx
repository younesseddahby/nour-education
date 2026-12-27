import Link from "next/link";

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

export default function HomePage() {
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
            <Link href="/inscription" className="rounded-full bg-teal-deep px-6 py-3 font-semibold text-white hover:bg-teal">
              Créer mon centre
            </Link>
            <Link href="/connexion" className="rounded-full border-2 border-teal-deep px-6 py-3 font-semibold text-teal-deep hover:bg-teal-soft">
              Se connecter
            </Link>
          </div>
          <p className="mt-3 text-sm text-ink/60">
            Projet étudiant gratuit, sans offre commerciale. Les centres
            inscrits et leurs données ne sont pas listés publiquement :
            chaque centre garde son espace privé.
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

      <section id="modules" aria-labelledby="modules-title" className="scroll-mt-6">
        <h2 id="modules-title" className="font-display text-3xl font-bold">Trois modules, une base partagée</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {MODULES.map((m) => (
            <article key={m.name} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
              <h3 className="font-display text-lg font-bold text-teal-deep">{m.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/80">{m.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="faq-title" className="scroll-mt-6">
        <h2 id="faq-title" className="font-display text-3xl font-bold">Questions fréquentes</h2>
        <div className="mt-6 space-y-3">
          {[
            ["Mes données sont-elles visibles par les autres centres ?", "Non. Chaque centre inscrit a son espace privé et ses données isolées : les centres et leurs élèves ne sont jamais listés publiquement, et un admin ne voit jamais les données d'un autre centre."],
            ["Faut-il un compte pour passer le test de niveau ?", "Non. Un parent ou un élève passe le test ou réserve une séance d'essai sans compte ; la demande qualifiée arrive ensuite dans le back-office du centre concerné."],
            ["La réservation vocale remplace-t-elle le clavier ?", "Non, elle le complète : une phrase remplit les champs, chaque champ reste corrigeable, et le repli texte est complet si le micro n'est pas disponible."],
            ["Combien ça coûte ?", "Rien : c'est un projet étudiant gratuit, sans offre commerciale. Aucun prix, aucun paiement demandé sur ce site et rien n'y est vendu. Vous pouvez créer un centre pour découvrir la plateforme ; le code source est public sous licence MIT (lien GitHub en pied de page)."],
          ].map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
              <summary className="cursor-pointer font-semibold text-teal-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-teal rounded">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-ink/80">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="zellige rounded-3xl p-8 text-center text-white shadow-lg" aria-labelledby="cta-final">
        <h2 id="cta-final" className="font-display text-3xl font-bold">Prêt à organiser votre centre ?</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-white/85">
          Créez votre centre, invitez vos enseignants, recevez vos premières demandes qualifiées.
          Projet étudiant gratuit, sans carte bancaire — vos données restent privées.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/inscription" className="rounded-full bg-saffron px-6 py-3 font-semibold text-ink hover:brightness-110">Créer mon centre</Link>
          <Link href="/connexion" className="rounded-full border-2 border-white/70 px-6 py-3 font-semibold text-white hover:bg-white/10">Se connecter</Link>
        </div>
      </section>

    </div>
  );
}
