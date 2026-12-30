import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { isDemoMode } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
import { Icon } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nour Éducation — plateforme pour centres d'enseignement",
  description:
    "Vitrine, test de niveau expliqué, réservation vocale et back-office complet pour centres de langues et de soutien scolaire. Multi-centre, données isolées.",
  openGraph: {
    title: "Nour Éducation — plateforme pour centres d'enseignement",
    description:
      "Orienter, recevoir les demandes et organiser un centre d'enseignement, en toute confidentialité.",
    url: "https://nour-education-delta.vercel.app",
    siteName: "Nour Éducation",
    locale: "fr_FR",
    type: "website",
  },
  twitter: { card: "summary", title: "Nour Éducation", description: "La plateforme des centres d'enseignement : orientation, réservation vocale, gestion complète." },
};

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Nour Éducation — accueil">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink text-base font-black text-white">
        N
      </span>
      <span className="text-lg font-bold tracking-tight text-ink">
        Nour <span className="text-royal">Éducation</span>
      </span>
    </Link>
  );
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser().catch(() => null);
  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col">
        <a href="#contenu"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:font-semibold">
          Aller au contenu
        </a>
        <header className="no-print sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <Logo />
            <span className="hidden text-[13px] text-muted md:inline">
              Manara · Sawtna · Kalima — une seule plateforme
            </span>
            <nav className="ml-auto flex items-center gap-2 text-sm sm:gap-3"
              aria-label="Navigation principale">
              {user ? (
                <>
                  <Link href={user.role === "eleve" ? "/espace-eleve" : "/app"}
                    className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 font-semibold text-white transition hover:bg-black">
                    <Icon name="dashboard" className="h-4 w-4" />
                    {user.role === "eleve" ? "Mon espace élève" : "Mon centre"}
                  </Link>
                  <LogoutButton />
                </>
              ) : (
                <>
                  <Link href="/connexion"
                    className="rounded-full px-3 py-2 font-medium text-ink-soft transition hover:bg-paper hover:text-ink">
                    Connexion
                  </Link>
                  <Link href="/connexion"
                    className="hidden rounded-full px-3 py-2 font-medium text-ink-soft transition hover:bg-paper hover:text-ink sm:inline">
                    Espace élève
                  </Link>
                  <Link href="/inscription"
                    className="rounded-full bg-ink px-4 py-2 font-semibold text-white transition hover:bg-black">
                    Créer mon centre
                  </Link>
                </>
              )}
            </nav>
          </div>
          {isDemoMode() && (
            <p className="border-t border-line bg-warn-soft px-4 py-1.5 text-center text-xs font-semibold text-warn"
              role="status">
              Mode démo local : aucune base PostgreSQL configurée (DATABASE_URL absente) — données en mémoire, fictives ou éphémères, jamais une production.
            </p>
          )}
        </header>

        <main id="contenu" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8">
          {children}
        </main>

        <footer className="no-print border-t border-line bg-white">
          <div className="mx-auto grid w-full max-w-[1400px] gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
                La plateforme qui aide les centres d&apos;enseignement à
                orienter les élèves, recevoir les demandes et organiser
                leur activité au quotidien, en toute confidentialité.
              </p>
              <p className="mt-4 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-violet-soft px-2.5 py-0.5 text-xs font-semibold text-violet-deep">Manara · orientation</span>
                <span className="rounded-full bg-aqua-soft px-2.5 py-0.5 text-xs font-semibold text-aqua-deep">Sawtna · voix</span>
                <span className="rounded-full bg-royal-soft px-2.5 py-0.5 text-xs font-semibold text-royal-deep">Kalima · gestion</span>
              </p>
            </div>
            <nav aria-label="Plateforme">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Plateforme</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                <li><Link className="hover:text-royal hover:underline" href="/#modules">Fonctionnalités</Link></li>
                <li><Link className="hover:text-royal hover:underline" href="/#parcours">Comment ça marche</Link></li>
                <li><Link className="hover:text-royal hover:underline" href="/inscription">Créer mon centre</Link></li>
                <li><Link className="hover:text-royal hover:underline" href="/connexion">Connexion</Link></li>
              </ul>
            </nav>
            <nav aria-label="Espace">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Espace</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                <li><Link className="hover:text-royal hover:underline" href="/app">Espace centre</Link></li>
                <li><Link className="hover:text-royal hover:underline" href="/espace-eleve">Espace élève</Link></li>
                <li><Link className="hover:text-royal hover:underline" href="/mot-de-passe-oublie">Mot de passe oublié</Link></li>
              </ul>
            </nav>
            <nav aria-label="Contact">
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Contact</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                <li>
                  <Link className="hover:text-royal hover:underline" href="/confidentialite">
                    Confidentialité
                  </Link>
                </li>
                <li>
                  <a className="hover:text-royal hover:underline"
                    href="https://github.com/houssainebenadou-bit"
                    target="_blank" rel="noopener noreferrer">
                    GitHub
                  </a>
                </li>
              </ul>
            </nav>
          </div>
          <div className="border-t border-line">
            <p className="mx-auto w-full max-w-[1400px] px-4 py-5 text-xs text-muted">
              © 2026 Nour Éducation — projet étudiant gratuit, code source sous licence MIT.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
