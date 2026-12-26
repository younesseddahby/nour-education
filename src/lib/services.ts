/**
 * Services applicatifs : slug, anti-abus basique des formulaires publics,
 * créneaux déjà réservés d'un centre.
 */
import type { Repository } from "./db/repository";
import { fold } from "./domain/kalima";

export function slugify(name: string): string {
  const slug = fold(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "centre";
}

export async function uniqueSlug(repo: Repository, name: string): Promise<string> {
  const base = slugify(name);
  let candidate = base;
  let n = 2;
  while (await repo.findCentreBySlug(candidate)) {
    candidate = `${base}-${n++}`;
  }
  return candidate;
}

/**
 * Anti-abus basique : fenêtre glissante en mémoire par clé (IP + centre).
 * Suffisant pour une démo/portfolio ; en production à fort trafic, passer
 * à un limiteur partagé (ex. Upstash) — limite annoncée dans le README.
 */
const hits = new Map<string, number[]>();

export function rateLimit(
  key: string, max: number, windowMs: number, now: number = Date.now(),
): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientKey(req: Request, scope: string): string {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${scope}:${ip}`;
}

/** Créneaux « jour|HH:MM » déjà réservés (demandes de réservation actives). */
export async function bookedSlots(
  repo: Repository, centreId: string,
): Promise<Set<string>> {
  const data = await repo.getCentreData(centreId);
  const booked = new Set<string>();
  for (const lead of data.leads) {
    if (lead.kind !== "reservation" || lead.status === "archive") continue;
    const day = lead.detail.day, time = lead.detail.time;
    if (typeof day === "string" && typeof time === "string") {
      booked.add(`${day}|${time}`);
    }
  }
  return booked;
}

/** Langues proposées dans la demande d'inscription publique. */
export const INSCRIPTION_LANGUAGES = [
  "Anglais", "Français", "Espagnol", "Allemand", "Arabe",
  "Mathématiques", "Physique-Chimie", "Soutien scolaire", "Autre",
] as const;

export const INSCRIPTION_LEVELS = [
  "Je ne sais pas", "A1", "A2", "B1", "B2", "C1",
] as const;

export interface InscriptionInput {
  studentName: string;
  birthDate: string | null; // YYYY-MM-DD
  age: number | null;
  parentName: string;
  phone: string; // déjà normalisé par l'appelant
  email: string;
  language: string;
  level: string;
  note: string;
}

/**
 * Crée une demande d'inscription (lead kind "inscription") dans le
 * back-office du centre. Aucun prix, aucun compte créé : l'admin
 * contacte la famille puis convertit en élève inscrit.
 */
export async function createInscriptionLead(
  repo: Repository, centreId: string, input: InscriptionInput,
  reference: string,
) {
  return repo.createLead(centreId, {
    kind: "inscription", status: "nouveau",
    studentName: input.studentName, parentName: input.parentName,
    phone: input.phone, email: input.email,
    detail: {
      birthDate: input.birthDate, age: input.age,
      language: input.language, level: input.level, note: input.note,
    },
    reference, convertedStudentId: null,
  });
}
