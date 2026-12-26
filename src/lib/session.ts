/** Lecture de session côté serveur (pages + server actions). */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, userFromToken } from "./auth";
import { ensureDemo, getRepo } from "./db";
import type { Centre, User } from "./domain/types";

export async function currentUser(): Promise<User | null> {
  await ensureDemo();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return userFromToken(getRepo(), token);
}

/** Back-office : admin et enseignant uniquement, jamais un élève. */
export async function requireUser(): Promise<{ user: User; centre: Centre }> {
  const user = await currentUser();
  if (!user) redirect("/connexion");
  if (user.role === "eleve") redirect("/espace-eleve");
  const centre = await getRepo().findCentreById(user.centreId);
  if (!centre) redirect("/connexion");
  return { user, centre };
}

/** Actions réservées à l'admin du centre (paiements, demandes, équipe…). */
export async function requireAdmin(): Promise<{ user: User; centre: Centre }> {
  const ctx = await requireUser();
  if (ctx.user.role !== "admin") redirect("/app");
  return ctx;
}

/** Espace élève : compte eleve lié à une fiche, rien d'autre. */
export async function requireStudent(): Promise<{ user: User; centre: Centre }> {
  const user = await currentUser();
  if (!user) redirect("/connexion");
  if (user.role !== "eleve" || !user.studentId) redirect("/app");
  const centre = await getRepo().findCentreById(user.centreId);
  if (!centre) redirect("/connexion");
  return { user, centre };
}
