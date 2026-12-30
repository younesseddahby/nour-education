/**
 * Sélection du repository : PostgreSQL réel si DATABASE_URL est définie,
 * sinon mémoire locale (mode démo étiqueté, jamais présenté comme prod).
 *
 * Seeding démo : UNIQUEMENT en mode démo (pas de DATABASE_URL) ou si
 * SEED_DEMO=true est explicitement défini. En production normale,
 * ensureDemo() est un no-op : aucun centre fictif, aucun compte démo,
 * aucun mot de passe de démonstration n'est jamais créé.
 */
import { hashPassword } from "../auth";
import { MemoryRepository } from "./memory";
import { PostgresRepository } from "./postgres";
import type { Repository } from "./repository";
import {
  DEMO_STUDENT_PASSWORD, ensureDemoCentre, ensureDemoStudentAccount,
} from "./seed-demo";

const globalStore = globalThis as unknown as { __peRepo?: Repository };

export function isDemoMode(): boolean {
  return !process.env.DATABASE_URL;
}

/** Le seeding démo est-il autorisé dans cet environnement ? */
export function isDemoSeedingEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return !env.DATABASE_URL || env.SEED_DEMO === "true";
}

export function getRepo(): Repository {
  if (!globalStore.__peRepo) {
    const url = process.env.DATABASE_URL;
    globalStore.__peRepo = url
      ? new PostgresRepository(url)
      : new MemoryRepository();
  }
  return globalStore.__peRepo;
}

let demoReady: Promise<void> | null = null;

/**
 * Garantit l'existence du centre démo fictif (idempotent) — mais
 * seulement quand le seeding est autorisé (voir ci-dessus).
 */
export function ensureDemo(): Promise<void> {
  if (!isDemoSeedingEnabled()) return Promise.resolve();
  if (!demoReady) {
    demoReady = (async () => {
      // Mot de passe démo inutilisable pour se connecter : l'accès démo
      // passe uniquement par le bouton « Essayer la démo ».
      const hash = await hashPassword(
        `demo-${Math.random().toString(36)}-${Date.now()}`,
      );
      await ensureDemoCentre(getRepo(), hash);
      await ensureDemoStudentAccount(
        getRepo(), await hashPassword(DEMO_STUDENT_PASSWORD));
    })().catch((err) => {
      demoReady = null;
      throw err;
    });
  }
  return demoReady;
}
