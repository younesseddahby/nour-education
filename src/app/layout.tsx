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
              <Link className="hover:underline" href="/centre/centre-kalima-demo">Vitrine démo</Link>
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
        <footer className="border-t border-teal-deep/15 py-6 text-center text-sm text-ink/70">
          Nour Éducation — projet portfolio. Aucun prix imposé : les montants sont toujours saisis par le centre.
          <p className="mt-2">
            Conçu et développé par El Houssaine Benadou ·{" "}
            <a className="underline underline-offset-2 hover:opacity-80" href="mailto:houssainebenadou@gmail.com">houssainebenadou@gmail.com</a>{" · "}
            <a className="underline underline-offset-2 hover:opacity-80" href="https://github.com/houssainebenadou-bit" target="_blank" rel="noopener noreferrer">GitHub</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
