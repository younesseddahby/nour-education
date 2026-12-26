/**
 * Authentification : mots de passe hachés bcrypt, sessions opaques en
 * cookie httpOnly (seul le sha256 du jeton est stocké en base).
 */
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import type { Repository } from "./db/repository";
import type { User } from "./domain/types";

export const SESSION_COOKIE = "pe_session";
export const SESSION_DAYS = 7;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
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
  });
  return token;
}

/** Retourne l'utilisateur de la session, ou null (absente/expirée). */
export async function userFromToken(
  repo: Repository, token: string | undefined,
): Promise<User | null> {
  if (!token) return null;
  const session = await repo.findSession(hashToken(token));
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    await repo.deleteSession(session.id);
    return null;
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
