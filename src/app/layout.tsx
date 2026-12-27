import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { isDemoMode } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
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

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser().catch(() => null);
  return (
    <html lang="fr">
      <body className="min-h-screen flex flex-col">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:px-4 focus:py-2">
          Aller au contenu
        </a>
        <header className="zellige text-white">
          <div className="mx-auto max-w-6xl px-4 py-4 flex flex-wrap items-center gap-4">
            <Link href="/" className="font-display text-2xl font-bold tracking-tight">
              Nour <span className="text-saffron">Éducation</span>
            </Link>
            <span className="hidden md:inline text-sm text-white/80">
              Kalima · Manara · Sawtna — une seule plateforme
            </span>
            <nav className="ml-auto flex items-center gap-3 text-sm" aria-label="Navigation principale">
              {user ? (
                <>
                  <Link className="rounded-full bg-saffron px-4 py-1.5 font-semibold text-ink hover:brightness-110"
                    href={user.role === "eleve" ? "/espace-eleve" : "/app"}>
                    {user.role === "eleve" ? "Mon espace élève" : "Mon centre"}
                  </Link>
                  <LogoutButton />
                </>
              ) : (
                <>
                  <Link className="hover:underline" href="/connexion">Connexion</Link>
                  <Link className="hover:underline" href="/connexion">Espace élève</Link>
                  <Link className="rounded-full bg-saffron px-4 py-1.5 font-semibold text-ink hover:brightness-110" href="/inscription">
                    Créer mon centre
                  </Link>
                </>
              )}
            </nav>
          </div>
          {isDemoMode() && (
            <p className="bg-saffron text-ink text-center text-xs font-semibold px-4 py-1.5" role="status">
              Mode démo local : aucune base PostgreSQL configurée (DATABASE_URL absente) — données en mémoire, fictives ou éphémères, jamais une production.
            </p>
          )}
        </header>
        <main id="contenu" className="mx-auto w-full max-w-6xl px-4 py-8 flex-1">
          {children}
        </main>
        <footer className="bg-[#071f22] text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
            <div>
              <Link href="/" className="font-display text-2xl font-bold tracking-tight">
                Nour <span className="text-saffron">Éducation</span>
              </Link>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
                La plateforme qui aide les centres d&apos;enseignement à
                orienter les élèves, recevoir les demandes et organiser
                leur activité au quotidien, en toute confidentialité.
              </p>
            </div>
            <nav aria-label="Plateforme">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-saffron">Plateforme</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-white/80">
                <li><Link className="hover:text-white hover:underline" href="/#modules">Fonctionnalités</Link></li>
                <li><Link className="hover:text-white hover:underline" href="/inscription">Créer mon centre</Link></li>
                <li><Link className="hover:text-white hover:underline" href="/connexion">Connexion</Link></li>
              </ul>
            </nav>
            <nav aria-label="Espace">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-saffron">Espace</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-white/80">
                <li><Link className="hover:text-white hover:underline" href="/app">Espace centre</Link></li>
                <li><Link className="hover:text-white hover:underline" href="/espace-eleve">Espace élève</Link></li>
                <li><Link className="hover:text-white hover:underline" href="/inscription">Inscrire un centre</Link></li>
              </ul>
            </nav>
            <nav aria-label="Contact">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-saffron">Contact</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-white/80">
                <li>
                  <a className="hover:text-white hover:underline" href="mailto:houssainebenadou@gmail.com">
                    houssainebenadou@gmail.com
                  </a>
                </li>
                <li>
                  <a className="hover:text-white hover:underline" href="https://github.com/houssainebenadou-bit" target="_blank" rel="noopener noreferrer">
                    GitHub
                  </a>
                </li>
              </ul>
            </nav>
          </div>
          <div className="border-t border-white/10">
            <p className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-white/60">
              © 2026 El Houssaine Benadou — Nour Éducation. Tous droits réservés.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
