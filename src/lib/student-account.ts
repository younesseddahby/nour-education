/**
 * Comptes élèves : créés uniquement par l'admin du centre (à la
 * conversion d'une demande, à l'ajout manuel ou depuis la fiche d'un
 * élève existant). Le mot de passe temporaire est généré côté serveur,
 * affiché UNE seule fois à l'admin qui le transmet à l'élève, et seul
 * son hash bcrypt est stocké. Aucun mot de passe choisi par l'admin
 * (évite les mots de passe faibles ou réutilisés).
 */
import { randomBytes } from "node:crypto";
import { hashPassword } from "./auth";
import type { Repository } from "./db/repository";
import type { Student, User } from "./domain/types";

/** Mot de passe temporaire lisible mais fort : 4 groupes de 4 caractères. */
export function generateTemporaryPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(16);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

export type StudentAccountResult =
  | { ok: true; user: User; temporaryPassword: string }
  | { ok: false; error: string };

export async function createStudentAccount(
  repo: Repository, centreId: string, student: Student, emailRaw: string,
): Promise<StudentAccountResult> {
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    return { ok: false, error: "E-mail de l'élève invalide." };
  }
  if (student.centreId !== centreId) {
    return { ok: false, error: "Élève introuvable dans ce centre." };
  }
  if (await repo.findUserByStudentId(centreId, student.id)) {
    return { ok: false, error: "Cet élève a déjà un compte." };
  }
  if (await repo.findUserByEmail(email)) {
    return { ok: false, error: "Cet e-mail est déjà utilisé par un compte." };
  }
  const temporaryPassword = generateTemporaryPassword();
  const user = await repo.createUser({
    centreId, email, name: student.name, role: "eleve",
    studentId: student.id, passwordHash: await hashPassword(temporaryPassword),
  });
  return { ok: true, user, temporaryPassword };
}

/** Nouveau mot de passe temporaire (sessions de l'élève coupées). */
export async function resetStudentPassword(
  repo: Repository, centreId: string, studentId: string,
): Promise<StudentAccountResult> {
  const user = await repo.findUserByStudentId(centreId, studentId);
  if (!user || user.role !== "eleve") {
    return { ok: false, error: "Aucun compte élève pour cette fiche." };
  }
  const temporaryPassword = generateTemporaryPassword();
  const done = await repo.setUserPassword(
    centreId, user.id, await hashPassword(temporaryPassword));
  if (!done) return { ok: false, error: "Réinitialisation impossible." };
  return { ok: true, user, temporaryPassword };
}
