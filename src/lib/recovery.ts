/**
 * Codes de récupération admin/enseignant : le chemin de réinitialisation
 * qui fonctionne sans aucun service externe (pas de SMTP requis).
 * - 8 codes à usage unique, format XXXX-XXXX-XXXX (~60 bits d'entropie) ;
 * - affichés UNE seule fois à la génération, seul leur sha256 est stocké ;
 * - régénérer invalide tous les anciens codes ;
 * - la réinitialisation consomme le code et coupe toutes les sessions.
 */
import { createHash, randomBytes } from "node:crypto";
import { hashPassword, verifyPassword } from "./auth";
import type { Repository } from "./db/repository";
import type { User } from "./domain/types";

export const RECOVERY_CODE_COUNT = 8;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans I/O/0/1 ambigus

export function generateRecoveryCode(): string {
  const bytes = randomBytes(12);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]);
  return [0, 4, 8].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

/** Normalisation avant hash : casse et tirets indifférents à la saisie. */
export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256")
    .update(`recovery:${normalizeRecoveryCode(code)}`)
    .digest("hex");
}

/**
 * Génère un nouveau jeu de codes pour le compte (les anciens sont
 * invalidés) et retourne les codes en clair — à montrer une seule fois.
 */
export async function generateRecoveryCodes(
  repo: Repository, userId: string, count: number = RECOVERY_CODE_COUNT,
): Promise<string[]> {
  const codes = Array.from({ length: count }, generateRecoveryCode);
  await repo.replaceRecoveryCodes(userId, codes.map(hashRecoveryCode));
  return codes;
}

/** Nombre de codes encore utilisables (affichage réglages). */
export async function recoveryCodesRemaining(
  repo: Repository, userId: string,
): Promise<number> {
  const rows = await repo.listRecoveryCodes(userId);
  return rows.filter((r) => !r.usedAt).length;
}

export type ResetResult = { ok: true; user: User } | { ok: false };

/**
 * Réinitialisation par code de récupération. Échec générique unique
 * (e-mail inconnu, rôle élève, code faux ou déjà utilisé : indiscernables).
 */
export async function resetPasswordWithRecoveryCode(
  repo: Repository, email: string, code: string, newPassword: string,
): Promise<ResetResult> {
  const user = await repo.findUserByEmail(email.trim().toLowerCase());
  if (!user || user.role === "eleve") return { ok: false };
  const consumed = await repo.consumeRecoveryCode(
    user.id, hashRecoveryCode(code));
  if (!consumed) return { ok: false };
  const done = await repo.setUserPassword(
    user.centreId, user.id, await hashPassword(newPassword));
  return done ? { ok: true, user } : { ok: false };
}

/**
 * Changement de mot de passe connecté (mot de passe actuel requis).
 * Coupe toutes les sessions : l'appelant doit en rouvrir une pour
 * l'utilisateur courant s'il veut le garder connecté.
 */
export async function changePassword(
  repo: Repository, user: User,
  currentPassword: string, newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (newPassword.length < 8) {
    return { ok: false, error: "Mot de passe de 8 caractères minimum." };
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, error: "Mot de passe actuel incorrect." };
  }
  const done = await repo.setUserPassword(
    user.centreId, user.id, await hashPassword(newPassword));
  return done
    ? { ok: true }
    : { ok: false, error: "Changement impossible." };
}
