/**
 * Authentification : mots de passe hachés bcrypt, sessions opaques en
 * cookie httpOnly (seul le sha256 du jeton est stocké en base).
 * Durcissement : comparaison bcrypt factice pour les e-mails inconnus
 * (pas d'oracle temporel), throttling par compte+IP avec verrouillage
 * exponentiel, rotation de session à la connexion, expiration
 * d'inactivité 48 h (absolue 7 jours).
 */
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import type { Repository } from "./db/repository";
import type { User } from "./domain/types";

export const SESSION_COOKIE = "pe_session";
export const SESSION_DAYS = 7;
export const SESSION_IDLE_MS = 48 * 3_600_000; // 48 h sans activité
const SESSION_TOUCH_MS = 15 * 60_000; // lastSeenAt mis à jour au plus /15 min

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Hash bcrypt d'une valeur aléatoire jetée : comparer contre lui quand
 * l'e-mail est inconnu, pour un temps de réponse indiscernable.
 */
const DUMMY_HASH =
  "$2b$12$yCry.jwpt1KqHSaFG.Ic4.vcULt4bU5.ihc6zfUSs1ir.k/8tLvqW";

export async function verifyPasswordOrDummy(
  password: string, hash: string | null | undefined,
): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return hash ? ok : false;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(repo: Repository, userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await repo.createSession({
    id: hashToken(token), userId,
    createdAt: now.toISOString(), expiresAt: expires.toISOString(),
    lastSeenAt: now.toISOString(),
  });
  return token;
}

/**
 * Retourne l'utilisateur de la session, ou null (absente, expirée
 * absolue, ou inactive depuis plus de 48 h). Met à jour lastSeenAt
 * de façon throttlée.
 */
export async function userFromToken(
  repo: Repository, token: string | undefined, now: Date = new Date(),
): Promise<User | null> {
  if (!token) return null;
  const session = await repo.findSession(hashToken(token));
  if (!session) return null;
  const lastSeen = new Date(session.lastSeenAt ?? session.createdAt).getTime();
  if (new Date(session.expiresAt).getTime() <= now.getTime() ||
      now.getTime() - lastSeen > SESSION_IDLE_MS) {
    await repo.deleteSession(session.id);
    return null;
  }
  if (now.getTime() - lastSeen > SESSION_TOUCH_MS) {
    await repo.touchSession(session.id, now.toISOString());
  }
  return repo.findUserById(session.userId);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  };
}

// ------------------------------------------------------------ throttling

interface LoginAttempt { failures: number; lockedUntil: number; lastAt: number }
const loginAttempts = new Map<string, LoginAttempt>();

export const LOGIN_FREE_FAILURES = 5;
export const LOGIN_MAX_LOCK_MS = 15 * 60_000;

/** Clé de throttling : compte + IP (un attaquant ne verrouille pas la victime partout). */
export function loginThrottleKey(email: string, ip: string): string {
  return `${email.trim().toLowerCase()}|${ip}`;
}

export function checkLoginThrottle(
  key: string, now: number = Date.now(),
): { allowed: boolean; retryAfterMs: number } {
  const attempt = loginAttempts.get(key);
  if (!attempt || attempt.lockedUntil <= now) {
    return { allowed: true, retryAfterMs: 0 };
  }
  return { allowed: false, retryAfterMs: attempt.lockedUntil - now };
}

/**
 * Enregistre un échec : après 5 échecs, verrouillage exponentiel
 * 30 s, 1 min, 2 min… plafonné à 15 min. Retourne le délai de
 * verrouillage en ms (0 si encore libre).
 */
export function recordLoginFailure(
  key: string, now: number = Date.now(),
): number {
  const attempt = loginAttempts.get(key) ?? { failures: 0, lockedUntil: 0, lastAt: 0 };
  // Une heure sans échec remet le compteur à zéro.
  if (now - attempt.lastAt > 3_600_000) attempt.failures = 0;
  attempt.failures++;
  attempt.lastAt = now;
  let lockMs = 0;
  if (attempt.failures > LOGIN_FREE_FAILURES) {
    lockMs = Math.min(
      30_000 * 2 ** (attempt.failures - LOGIN_FREE_FAILURES - 1),
      LOGIN_MAX_LOCK_MS,
    );
    attempt.lockedUntil = now + lockMs;
  }
  loginAttempts.set(key, attempt);
  // Bornage mémoire : purge occasionnelle des vieilles entrées.
  if (loginAttempts.size > 10_000) {
    for (const [k, v] of loginAttempts) {
      if (now - v.lastAt > 3_600_000) loginAttempts.delete(k);
    }
  }
  return lockMs;
}

export function recordLoginSuccess(key: string): void {
  loginAttempts.delete(key);
}

/** Nombre d'échecs récents (pour un délai de réponse progressif). */
export function loginFailureCount(key: string): number {
  return loginAttempts.get(key)?.failures ?? 0;
}
