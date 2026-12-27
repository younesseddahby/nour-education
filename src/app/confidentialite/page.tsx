import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confidentialité — Nour Éducation",
  description:
    "Quelles données Nour Éducation traite, où elles sont stockées et comment demander leur suppression.",
};

export default function ConfidentialitePage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-bold text-teal-deep">Confidentialité</h1>
      <p className="leading-relaxed text-ink/80">
        Nour Éducation est un <strong>projet étudiant gratuit</strong>, sans offre
        commerciale. Cette page décrit simplement, sans jargon juridique, ce que
        l&apos;application fait des données qu&apos;on lui confie. Il n&apos;y a ni
        publicité, ni outil de mesure d&apos;audience, ni vente de données.
      </p>

      <section aria-labelledby="donnees">
        <h2 id="donnees" className="font-display text-xl font-bold text-teal-deep">
          Données traitées
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 ps-6 leading-relaxed text-ink/80">
          <li>
            <strong>Comptes</strong> (admin de centre, enseignant, élève) : adresse
            e-mail et mot de passe uniquement sous forme de hachage bcrypt — le mot
            de passe en clair n&apos;est jamais stocké.
          </li>
          <li>
            <strong>Données du centre</strong>, saisies par le centre lui-même :
            élèves, enseignants, groupes, emploi du temps, présence et paiements
            suivis (montants saisis par le centre ; aucun encaissement en ligne,
            aucune donnée bancaire).
          </li>
          <li>
            <strong>Demandes publiques</strong> (test de niveau, réservation,
            demande d&apos;inscription) : nom, téléphone, e-mail optionnel, réponses
            au test et score, créneau demandé, message éventuel. Elles arrivent
            uniquement dans l&apos;espace privé du centre concerné.
          </li>
          <li>
            <strong>Anti-abus</strong> : l&apos;adresse IP est utilisée en mémoire,
            brièvement, pour limiter les envois répétés sur les formulaires publics.
          </li>
        </ul>
      </section>

      <section aria-labelledby="stockage">
        <h2 id="stockage" className="font-display text-xl font-bold text-teal-deep">
          Stockage et isolation
        </h2>
        <p className="mt-2 leading-relaxed text-ink/80">
          Les données sont stockées dans une base PostgreSQL (Neon) et le site est
          hébergé sur Vercel : ces prestataires traitent techniquement les données
          pour faire fonctionner le service, rien d&apos;autre. Chaque centre a ses
          données isolées : les centres inscrits ne sont pas listés publiquement et
          un centre ne voit jamais les données d&apos;un autre. Sans base configurée
          (développement local), les données vivent en mémoire et disparaissent au
          redémarrage — l&apos;interface l&apos;indique alors explicitement.
        </p>
        <p className="mt-2 leading-relaxed text-ink/80">
          Les moteurs de test, de réservation et d&apos;alertes sont des règles
          déterministes locales : aucune donnée n&apos;est envoyée à un fournisseur
          d&apos;IA. La réservation vocale utilise la reconnaissance vocale du
          navigateur (Web Speech API) : selon le navigateur, le traitement de la
          voix peut passer par ses propres services ; le repli texte est toujours
          disponible.
        </p>
      </section>

      <section aria-labelledby="cookies">
        <h2 id="cookies" className="font-display text-xl font-bold text-teal-deep">
          Cookies et sessions
        </h2>
        <p className="mt-2 leading-relaxed text-ink/80">
          Un seul cookie, strictement nécessaire : le jeton de session de connexion
          (<code>httpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> en
          production, expiration 7 jours). Seul le hachage SHA-256 du jeton est
          stocké en base. Aucun cookie publicitaire ou de suivi.
        </p>
      </section>

      <section aria-labelledby="droits">
        <h2 id="droits" className="font-display text-xl font-bold text-teal-deep">
          Accès et suppression
        </h2>
        <p className="mt-2 leading-relaxed text-ink/80">
          Les données d&apos;un centre sont gérées par son admin dans son espace
          privé. Pour toute question, demande d&apos;accès ou de suppression
          concernant ce projet, contactez l&apos;auteur via{" "}
          <a
            className="font-semibold text-teal-deep underline underline-offset-2"
            href="https://github.com/houssainebenadou-bit"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          .
        </p>
      </section>
    </article>
  );
}
