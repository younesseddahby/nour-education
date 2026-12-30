/**
 * Services applicatifs : slug, anti-abus des formulaires publics,
 * créneaux de réservation datés, inscription d'un centre (transaction +
 * codes de récupération), mensualités générées, présence validée.
 */
import { hashPassword } from "./auth";
import {
  isUniqueViolation, isValidIsoDate, todayIso, UniqueViolationError,
  type AttendanceEntry, type Repository,
} from "./db/repository";
import { fold } from "./domain/kalima";
import { ALL_SLOTS, DAYS, DEMO_FULL_SLOTS } from "./domain/sawtna";
import type { Centre, User } from "./domain/types";
import { generateRecoveryCodes } from "./recovery";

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
 * Anti-abus basique : fenêtre glissante en mémoire par clé (IP + scope).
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

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function clientKey(req: Request, scope: string): string {
  return `${scope}:${clientIp(req)}`;
}

// ------------------------------------------------------------- réservation

/** Capacité d'un créneau d'essai : une réservation active par date+heure. */
export const TRIAL_SLOT_CAPACITY = 1;
/** Horizon de réservation accepté (jours). */
export const BOOKING_HORIZON_DAYS = 60;

/** Jour de semaine (lundi=0) d'une date ISO, ou null si invalide. */
export function weekdayOf(dayDate: string): number | null {
  if (!isValidIsoDate(dayDate)) return null;
  const d = new Date(dayDate + "T00:00:00Z");
  return (d.getUTCDay() + 6) % 7;
}

/** Prochaine date (aujourd'hui inclus) tombant le jour nommé. */
export function nextDateForDay(day: string, today: string = todayIso()): string | null {
  const spec = DAYS[day];
  if (!spec || !isValidIsoDate(today)) return null;
  const current = weekdayOf(today)!;
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + ((spec[0] - current + 7) % 7));
  return d.toISOString().slice(0, 10);
}

export type BookingDateCheck =
  | { ok: true; dayDate: string }
  | { ok: false; error: string };

/**
 * Valide le couple (jour nommé, date) d'une réservation : date réelle,
 * pas dans le passé, horizon borné, jour de semaine cohérent avec le
 * jour nommé. Sans date fournie, la prochaine occurrence est calculée
 * (rétrocompatibilité avec l'ancien client).
 */
export function validateBookingDate(
  day: string, dayDate: string | null, today: string = todayIso(),
): BookingDateCheck {
  if (!(day in DAYS)) return { ok: false, error: "Jour invalide." };
  const date = dayDate ?? nextDateForDay(day, today);
  if (!date || !isValidIsoDate(date)) {
    return { ok: false, error: "Date invalide." };
  }
  if (date < today) {
    return { ok: false, error: "Cette date est déjà passée. Choisissez un autre jour." };
  }
  const horizon = new Date(today + "T00:00:00Z");
  horizon.setUTCDate(horizon.getUTCDate() + BOOKING_HORIZON_DAYS);
  if (date > horizon.toISOString().slice(0, 10)) {
    return { ok: false, error: "Date trop lointaine. Choisissez un jour plus proche." };
  }
  if (weekdayOf(date) !== DAYS[day][0]) {
    return { ok: false, error: "Le jour ne correspond pas à la date." };
  }
  return { ok: true, dayDate: date };
}

/**
 * Créneaux déjà réservés, clés datées « YYYY-MM-DD|HH:MM ». Les
 * anciennes réservations sans date gardent leur clé historique
 * « jour|HH:MM » (le moteur Sawtna comprend les deux).
 */
export async function bookedSlots(
  repo: Repository, centreId: string,
): Promise<Set<string>> {
  const data = await repo.getCentreData(centreId);
  const booked = new Set<string>();
  for (const lead of data.leads) {
    if (lead.kind !== "reservation" || lead.status === "archive") continue;
    const { day, dayDate, time } = lead.detail;
    if (typeof time !== "string") continue;
    if (typeof dayDate === "string" && isValidIsoDate(dayDate)) {
      booked.add(`${dayDate}|${time}`);
    } else if (typeof day === "string") {
      booked.add(`${day}|${time}`);
    }
  }
  return booked;
}

/**
 * Heures d'essai encore libres pour une date donnée : grille datée
 * (ALL_SLOTS), capacité TRIAL_SLOT_CAPACITY par heure, créneaux fictifs
 * complets uniquement pour le centre démo.
 */
export async function availableTrialSlots(
  repo: Repository, centreId: string, day: string, dayDate: string,
  isDemo = false,
): Promise<string[]> {
  const booked = await bookedSlots(repo, centreId);
  return ALL_SLOTS.filter((time) =>
    !booked.has(`${dayDate}|${time}`) &&
    !booked.has(`${day}|${time}`) &&
    !(isDemo && DEMO_FULL_SLOTS.has(`${day}|${time}`)));
}

// ------------------------------------------------------------- inscription

export interface RegisterInput {
  centreName: string;
  city: string;
  name: string;
  email: string;
  password: string;
}

export type RegisterResult =
  | { status: "created"; centre: Centre; user: User; recoveryCodes: string[] }
  | { status: "email_taken" };

/**
 * Crée un centre + son admin atomiquement, avec codes de récupération.
 * E-mail déjà pris → "email_taken" sans rien créer (l'API répond de
 * façon générique, sans oracle). Course sur le slug → nouvel essai
 * avec suffixe, jamais de 500.
 */
export async function registerCentre(
  repo: Repository, input: RegisterInput,
): Promise<RegisterResult> {
  const email = input.email.trim().toLowerCase();
  if (await repo.findUserByEmail(email)) return { status: "email_taken" };
  const passwordHash = await hashPassword(input.password);
  const base = slugify(input.centreName);
  for (let attempt = 0; attempt < 12; attempt++) {
    const slug = attempt === 0
      ? await uniqueSlug(repo, input.centreName)
      : `${base}-${attempt + 1}-${Math.random().toString(36).slice(2, 6)}`;
    try {
      const { centre, user } = await repo.createCentreWithAdmin(
        {
          name: input.centreName, slug, city: input.city,
          description: "", isDemo: false,
        },
        {
          email, name: input.name, role: "admin",
          studentId: null, passwordHash,
        },
      );
      const recoveryCodes = await generateRecoveryCodes(repo, user.id);
      return { status: "created", centre, user, recoveryCodes };
    } catch (err) {
      if (err instanceof UniqueViolationError || isUniqueViolation(err)) {
        // E-mail pris entre-temps, ou slug pris : distinguer sans oracle
        // côté API — ici on revérifie l'e-mail, sinon on retente le slug.
        if (await repo.findUserByEmail(email)) {
          return { status: "email_taken" };
        }
        continue;
      }
      throw err;
    }
  }
  throw new Error("Impossible de créer le centre (slug).");
}

// ------------------------------------------------------------- mensualités

export interface MonthlyFeesResult { created: number; skipped: number }

/**
 * Génère les mensualités d'un mois ("YYYY-MM") pour les élèves des
 * groupes ayant un monthlyFee > 0. Idempotent par élève+mois (monthKey,
 * index unique) : relancer ne crée aucun doublon, même après
 * soft-delete d'une mensualité générée. Échéance : le 5 du mois.
 */
export async function generateMonthlyFees(
  repo: Repository, centreId: string, month: string,
): Promise<MonthlyFeesResult> {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Mois invalide (format YYYY-MM).");
  }
  const data = await repo.getCentreData(centreId);
  let created = 0, skipped = 0;
  for (const group of data.groups) {
    if (!group.monthlyFee || group.monthlyFee <= 0) continue;
    for (const student of data.students) {
      if (student.groupId !== group.id) continue;
      const exists = data.payments.some(
        (p) => p.studentId === student.id && p.monthKey === month);
      if (exists) { skipped++; continue; }
      try {
        await repo.createPayment(centreId, {
          studentId: student.id, amount: group.monthlyFee,
          label: `Mensualité ${month}`, dueDate: `${month}-05`,
          paidOn: null, monthKey: month,
        });
        created++;
      } catch (err) {
        if (isUniqueViolation(err)) { skipped++; continue; }
        throw err;
      }
    }
  }
  return { created, skipped };
}

// ------------------------------------------------------------- présence

/** Date de présence valide : format réel, pas dans le futur. */
export function validateAttendanceDate(
  sessionDate: string, today: string = todayIso(),
): boolean {
  return isValidIsoDate(sessionDate) && sessionDate <= today;
}

/**
 * Enregistre une présence après validation (date, pas de futur).
 * Lève Error si la date est invalide ; les entrées étrangères au
 * centre sont ignorées par le repository.
 */
export async function recordAttendance(
  repo: Repository, centreId: string, entries: AttendanceEntry[],
  today: string = todayIso(),
): Promise<void> {
  for (const entry of entries) {
    if (!validateAttendanceDate(entry.sessionDate, today)) {
      throw new Error(`Date de séance invalide : ${entry.sessionDate}`);
    }
  }
  await repo.setAttendance(centreId, entries);
}

// ------------------------------------------------------------- inscription publique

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
