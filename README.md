# Nour Éducation — plateforme pour centres d'enseignement

**Application en ligne :** https://nour-education-delta.vercel.app

**Auteur :** El Houssaine Benadou — https://github.com/houssainebenadou-bit

> **Projet étudiant gratuit, sans offre commerciale.** Rien n'est vendu ici :
> aucun prix, aucun paiement. Code source public sous licence MIT.
> Confidentialité : page [`/confidentialite`](https://nour-education-delta.vercel.app/confidentialite)
> de l'application (données, stockage, cookies, suppression).

![Page d'accueil de Nour Éducation](docs/screenshot.png)

Une seule plateforme multi-centre qui combine trois modules — d'abord
prototypés et testés en Python, puis portés en TypeScript — reliés par une
base de données partagée :

- **Manara** — orientation et test de niveau : 8 questions adaptées à la
  matière (mathématiques, français, physique-chimie, anglais) et au niveau
  scolaire, choisies dans une banque de 50, score pondéré par la
  difficulté, correction expliquée, recommandation de programme avec ses
  raisons règle par règle.
- **Sawtna** — réservation d'une séance d'essai à la voix (Web Speech API,
  fr-FR) ou au texte : « je veux un cours d'anglais jeudi à 14h » remplit
  plusieurs champs d'un coup, corrections à tout moment (« non, plutôt
  vendredi »), compréhension du français et de la darija translittérée.
- **Kalima** — back-office du centre : étudiants, enseignants, groupes
  A1–C1, emploi du temps hebdomadaire, présence, paiements suivis
  (montants toujours saisis par le centre, aucun tarif imposé), alertes
  calculées et tableau de bord avec graphiques.

**La boucle complète** : un visiteur passe le test, réserve par la voix
ou envoie une **demande d'inscription** sur la vitrine publique du centre
(sans compte) → une demande qualifiée (score et recommandation, créneau,
ou dossier d'inscription) apparaît dans le back-office → l'admin
contacte puis **convertit en élève inscrit en un clic**, dans le groupe
choisi, avec **création optionnelle du compte élève** → l'élève se
connecte à son **espace personnel** (groupe, séances, présence,
paiements) pendant que présence, paiements et alertes prennent le
relais côté centre.

## Fonctionnalités

- **Multi-centre isolé** : chaque centre inscrit a sa vitrine
  (`/centre/<slug>`), ses données et ses comptes. Toute requête serveur
  filtre sur `centre_id` ; un admin ne voit jamais les données d'un autre
  centre (testé automatiquement, voir plus bas).
- **Rôles** : admin du centre (tout), enseignant (tableau de bord,
  étudiants, groupes, emploi du temps, présence — pas les paiements ni
  les demandes), **élève** (espace personnel uniquement : son groupe et
  son niveau, son enseignant, ses séances, sa présence, ses paiements —
  jamais le back-office ni les données d'un autre élève, isolation
  filtrée côté serveur par centre + fiche élève), visiteur/parent
  (vitrine, test, réservation, demande d'inscription, sans compte).
- **Demande d'inscription publique** (`/centre/<slug>/demande-inscription`) :
  nom de l'élève, date de naissance ou âge, parent/tuteur, téléphone,
  e-mail optionnel, langue/matière, niveau déclaré, message. Même
  protection que la réservation (Zod, honeypot, consentement,
  rate-limit). Arrive dans **Demandes** avec le badge « Demande
  d'inscription », convertible en élève comme les autres demandes.
- **Comptes élèves** : créés uniquement par l'admin (à la conversion
  d'une demande, à l'ajout manuel ou depuis la fiche d'un élève
  existant). Le mot de passe temporaire est **généré côté serveur,
  affiché une seule fois** à l'admin qui le transmet à l'élève ; seul
  son hash bcrypt est stocké. Réinitialisation possible depuis la
  liste des élèves (les sessions de l'élève sont alors coupées).
  Connexion par le même formulaire `/connexion` : l'élève arrive
  directement dans `/espace-eleve`.
- **Comptes** : inscription/connexion, mots de passe hachés avec bcrypt,
  sessions opaques en cookie `httpOnly` (seul le SHA-256 du jeton est
  stocké en base), expiration 7 jours.
- **Confidentialité publique** : la page d'accueil ne liste aucun centre
  inscrit. Aucune session démo publique n'est créée sans authentification ;
  les données des centres, élèves, demandes et paiements restent dans les
  espaces privés protégés par rôle.
- **Anti-abus basique** sur les formulaires publics : honeypot,
  consentement explicite, validation serveur complète (le score du test
  est re-noté côté serveur, le créneau de réservation re-vérifié),
  limitation de débit par IP.
- **Alertes calculées** (mêmes seuils que le prototype Python initial) : groupe presque
  plein (≥ 85 %), complet, remplissage faible (< 40 %), absences répétées
  (≥ 3), paiement en retard, échéance proche (≤ 7 jours), conflits
  d'emploi du temps (même enseignant ou même salle).
- Interface française, responsive, accessible (labels, focus visible,
  `aria-live` sur la conversation, `prefers-reduced-motion`).

## Stack et bibliothèques

| Rôle | Choix | Pourquoi |
|---|---|---|
| Framework | **Next.js 15.5.31** (App Router) + React 19.1.2 + TypeScript 5.9.3 | Pages serveur, server actions et routes API dans un seul projet, déploiement Vercel natif. Version corrigée pour la faille de décembre 2025. |
| Style | **Tailwind CSS 4.1.16** | Design distinctif (teal profond, safran, motif zellige en CSS pur) sans images externes. |
| Base de données | **PostgreSQL** (Neon en production) via `DATABASE_URL` | Relationnel adapté aux données d'un centre ; Neon serverless convient à Vercel. |
| ORM / migrations | **Drizzle ORM 0.44.7** + Drizzle Kit 0.31.5 | Schéma TypeScript lisible, migrations SQL versionnées et relisibles, requêtes proches du SQL — plus léger que Prisma sur serverless (pas de moteur binaire). |
| Pilote | **@neondatabase/serverless 1.0.2** | HTTP, sans pool à gérer sur Vercel. |
| Validation | **Zod 3.25.76** | Schémas partagés pour les formulaires et les routes publiques. |
| Mots de passe | **bcryptjs 3.0.2** | Hachage bcrypt pur JS, sans compilation native. |
| Graphiques | **Recharts 3.3.0** | Remplissage des groupes et répartition des paiements. |
| Tests | **Vitest 3.2.4** | Moteurs, auth et isolation multi-centre sans serveur PostgreSQL. |

Versions épinglées dans `package.json`, `package-lock.json` commité.

### Architecture en couches

```
src/lib/domain/   Moteurs purs (kalima, manara, sawtna) + types
src/lib/db/       Interface Repository + implémentation PostgreSQL (Drizzle)
                  + implémentation mémoire (démo locale et tests) + seed démo
src/lib/          Auth (bcrypt, sessions), services (slug, anti-abus), session serveur
src/app/          Pages (vitrine, test, réservation, back-office), routes API, server actions
tests/            Tests Vitest
drizzle/          Migrations SQL versionnées
db/schema.sql     Schéma PostgreSQL lisible
```

Sans `DATABASE_URL`, l'application démarre en **mode démo local**
(repository mémoire, bandeau explicite dans l'interface) : parfait pour
essayer et pour les tests, mais les données disparaissent au redémarrage
— ce n'est jamais présenté comme une production. Avec `DATABASE_URL`,
tout passe par PostgreSQL réel, centre démo fictif inclus (isolé des
centres réels).

## Schéma de base de données

10 tables ; chaque table métier porte `centre_id` (isolation structurelle).

| Table | Rôle |
|---|---|
| `centres` | Un centre d'enseignement (nom, slug public unique, ville, `is_demo`) |
| `users` | Comptes admin/enseignant d'un centre (e-mail unique, hash bcrypt, rôle) |
| `sessions` | Sessions (SHA-256 du jeton, expiration) |
| `teachers` | Enseignants du centre (langues en JSONB) |
| `groups` | Groupes A1–C1 (langue, enseignant, salle, capacité) |
| `students` | Étudiants inscrits (groupe, source : manuel/test/reservation/demo) |
| `slots` | Créneaux hebdomadaires récurrents (jour 0 = lundi, début/fin) |
| `attendance` | Présence par étudiant et par date (unique) |
| `payments` | Paiements suivis (montant saisi par le centre, échéance, payé le) |
| `leads` | Demandes vitrine : test (score, recommandation en JSONB) ou réservation (créneau), statut, conversion |

Schéma lisible : [`db/schema.sql`](db/schema.sql) ; source de vérité :
`src/lib/db/schema.ts` ; migrations : `drizzle/`.

## Installation locale

Prérequis : Node.js ≥ 20.

```bash
npm install
npm run dev        # http://localhost:3000 — mode démo local sans base
```

Cliquez « Créer mon centre » pour créer un centre à vous (en mémoire
tant qu'aucune base n'est configurée), puis connectez-vous à son espace
privé. Parcours à essayer : vitrine du centre → « Demande d'inscription »
→ demande visible dans **Demandes** → conversion avec e-mail de compte
élève → mot de passe temporaire affiché une fois → déconnexion →
connexion avec ce compte → espace élève.

```bash
npm test           # tests Vitest (moteurs, auth, isolation)
npm run typecheck  # tsc --noEmit
npm run build      # build de production
npm start          # servir le build
```

## Base PostgreSQL avec Neon (pas à pas)

1. Créez un compte sur [neon.tech](https://neon.tech) (offre gratuite
   suffisante pour démarrer) et un projet, par exemple `nour-education`.
2. Dans le projet Neon, ouvrez **Connection Details** et copiez la chaîne
   de connexion PostgreSQL (format
   `postgresql://utilisateur:motdepasse@hote/base?sslmode=require`).
3. Copiez `.env.example` en `.env.local` et collez la chaîne :
   `DATABASE_URL=postgresql://…` (ne commitez jamais ce fichier).
4. Appliquez les migrations versionnées :
   ```bash
   npm run db:migrate
   ```
5. Relancez `npm run dev` : le bandeau « mode démo local » disparaît,
   les données sont persistées dans Neon. Le centre démo fictif est créé
   automatiquement au premier accès (isolé, étiqueté).

Pour faire évoluer le schéma : modifiez `src/lib/db/schema.ts`, puis
`npm run db:generate` (nouvelle migration SQL dans `drizzle/`), relisez-la,
puis `npm run db:migrate`.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `DATABASE_URL` | Non (démo locale sans elle) | Chaîne PostgreSQL (Neon). Seul secret de l'application. |

Aucune clé API n'est requise : les trois moteurs sont déterministes et
locaux (pas d'appel à un modèle d'IA). `.env.example` ne contient aucune
valeur secrète.

## Déploiement Vercel (pas à pas)

> Rien n'est déployé automatiquement : ces étapes sont à faire par le
> propriétaire du projet, quand il le décide.

1. Poussez le dépôt sur GitHub.
2. Sur [vercel.com](https://vercel.com), **Add New → Project**, importez
   le dépôt (framework Next.js détecté automatiquement, aucun réglage de
   build à changer).
3. Dans **Environment Variables**, ajoutez `DATABASE_URL` avec la chaîne
   Neon (étape précédente). Sans elle, le site démarrerait en mode démo
   mémoire — à éviter en production.
4. Appliquez les migrations sur la base de production depuis votre
   machine : `DATABASE_URL=… npm run db:migrate`.
5. **Deploy**. Vérifiez : page d'accueil sans bandeau démo, création d'un
   centre, test de niveau sur sa vitrine, demande visible dans
   `/app/demandes`.

## Tests et vérification

`npm run lint` (ESLint, config Next), `npm run typecheck` (tsc strict) et
`npm run build` passent. Une CI GitHub Actions
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) rejoue
`npm ci`, les tests, le lint, le typecheck et le build à chaque push sur
`main` — sans `DATABASE_URL` (mode démo local en mémoire), donc sans secret. `npm test` — 30 tests Vitest :

- **Kalima** : statuts de paiement, dashboard, alertes (groupe complet,
  absences, retard, remplissage), conflits enseignant/salle, recherche
  sans accents, export CSV.
- **Manara** : banque de 50 questions, sélection déterministe de 8,
  notation pondérée (100 % / 0 %), recommandation expliquée (renfort
  terminale + examen), normalisation des numéros marocains.
- **Sawtna** : remplissage multi-champs en une phrase, conversation
  complète avec correction, créneau déjà réservé refusé, darija
  translittérée, extraction d'heure/téléphone dictés.
- **Auth** : hachage bcrypt, session valide/expirée, jeton brut jamais
  stocké.
- **Isolation multi-centre** : deux centres — lecture, suppression,
  présence, paiement et conversion de lead croisés tous refusés ; double
  conversion refusée ; centre démo idempotent et isolé.
- **Anti-abus** : limitation de débit, slug.
- **Inscription & espace élève** : demande d'inscription créée avec
  tous ses détails puis convertie (source `inscription`) ; compte élève
  créé par l'admin (mot de passe temporaire généré, hash bcrypt seul
  stocké, doublons e-mail/fiche refusés), connexion reconnue avec le
  rôle `eleve` ; espace élève limité à ses séances/présence/paiements
  (l'autre élève et un centre étranger ne voient rien) ;
  réinitialisation coupant les sessions ; compte élève démo idempotent
  même quand le centre démo existe déjà.

Les moteurs sont les ports TypeScript de prototypes Python initiaux
(Kalima 31 tests, Manara 21 tests, Sawtna 17 tests côté prototype), avec les
mêmes seuils et constantes — aucun chiffre n'est réinventé.

## Limites honnêtes

- **PostgreSQL non exercé sur un vrai serveur dans cet environnement**
  (pas de psql/docker local) : l'implémentation Drizzle est typée,
  compilée et ses migrations sont générées, mais le premier
  `db:migrate` + parcours complet sur Neon reste à valider par le
  propriétaire. L'isolation est prouvée sur l'implémentation mémoire,
  qui partage la même interface et les mêmes règles de filtrage.
- **Voix** : la reconnaissance vocale du navigateur (Web Speech API)
  fonctionne surtout sur Chrome et gère mal la darija en alphabet arabe ;
  le repli texte est complet. La compréhension est par règles
  déterministes, pas un modèle de langage.
- **Test de niveau** : estimation d'orientation (confiance « moyenne »
  affichée), banque de 50 questions rédigées pour le projet, pas un
  référentiel officiel. La banque est publique côté navigateur ; le score
  est re-noté côté serveur mais ce n'est pas un
  examen surveillé.
- **Paiements** : suivi et relances uniquement, aucun encaissement en
  ligne, aucun tarif imposé.
- **Anti-abus** : limitation de débit en mémoire par instance — suffisant
  en démo ; à fort trafic, passer à un limiteur partagé (ex. Upstash) et
  ajouter une vérification e-mail / réinitialisation de mot de passe
  en libre-service (absentes pour l'instant : les mots de passe
  temporaires des élèves sont générés et transmis par l'admin, qui peut
  les réinitialiser ; l'élève ne peut pas encore changer le sien).
- **Mode démo local** (sans `DATABASE_URL`) : données en mémoire,
  perdues au redémarrage, étiqueté comme tel dans l'interface.

## Licence

MIT — voir [LICENSE](LICENSE).

---

## Auteur

| | |
|---|---|
| **Copyright** | © 2026 El Houssaine Benadou |
| **Contact** | [houssainebenadou@gmail.com](mailto:houssainebenadou@gmail.com) |
| **GitHub** | [github.com/houssainebenadou-bit](https://github.com/houssainebenadou-bit) |
| **Application en ligne** | https://nour-education-delta.vercel.app |

Projet conçu et dirigé par son auteur, développé avec l'assistance d'outils d'IA — les choix produit, la relecture et la validation sont les siens.

**Vérifier en local :** `npm install` puis `npm run dev` (http://localhost:3000) · `npm test` · `npm run typecheck` · `npm run lint` · `npm run build`
