/**
 * Interface repository : les services métier ne parlent qu'à cette
 * interface. Deux implémentations :
 *  - PostgresRepository (Drizzle + Neon) quand DATABASE_URL est définie ;
 *  - MemoryRepository (démo locale étiquetée + tests d'isolation).
 * Règle d'isolation : TOUTE méthode de données métier prend centreId et
 * ne touche jamais une ligne d'un autre centre.
 *
 * Les types *Input rendent les champs ajoutés après coup optionnels
 * (défauts appliqués par le repository) : les anciens appels restent
 * valides.
 */
import type {
  Centre, CentreData, Group, Lead, LeadStatus, Payment,
  Session, Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";

/** Violation d'unicité (slug, e-mail, mensualité, créneau…). */
export class UniqueViolationError extends Error {
  constructor(public constraint: string) {
    super(`Unique violation: ${constraint}`);
    this.name = "UniqueViolationError";
  }
}

/** Créneau de réservation déjà pris (date + heure, même centre). */
export class BookingConflictError extends UniqueViolationError {
  constructor() {
    super("leads_booking_slot_uq");
    this.name = "BookingConflictError";
  }
}

/** Détecte une violation d'unicité, quelle que soit l'implémentation. */
export function isUniqueViolation(err: unknown): boolean {
  if (err instanceof UniqueViolationError) return true;
  const e = err as { code?: string; cause?: { code?: string }; message?: string };
  if (e?.code === "23505" || e?.cause?.code === "23505") return true;
  return /duplicate key|unique constraint/i.test(e?.message ?? "");
}

export type CentreInput = Omit<Centre, "id" | "createdAt" | "updatedAt">;
export type UserInput = Omit<User, "id" | "createdAt" | "updatedAt">;
export type TeacherInput =
  Omit<Teacher, "id" | "centreId" | "createdAt" | "updatedAt">;
export type GroupInput =
  Omit<Group, "id" | "centreId" | "createdAt" | "updatedAt" | "monthlyFee"> &
  { monthlyFee?: number | null };
export type StudentInput =
  Omit<Student, "id" | "centreId" | "createdAt" | "updatedAt" |
    "parentName" | "parentPhone" | "parentEmail" | "birthdate" | "archivedAt"> &
  Partial<Pick<Student,
    "parentName" | "parentPhone" | "parentEmail" | "birthdate" | "archivedAt">>;
export type SlotInput = Omit<Slot, "id" | "centreId">;
export type PaymentInput =
  Omit<Payment, "id" | "centreId" | "createdAt" | "updatedAt" |
    "amountPaid" | "monthKey" | "deletedAt"> &
  Partial<Pick<Payment, "amountPaid" | "monthKey" | "deletedAt">>;
export type LeadInput =
  Omit<Lead, "id" | "centreId" | "createdAt" | "updatedAt">;
export type SessionInput =
  Omit<Session, "lastSeenAt"> & { lastSeenAt?: string };

export interface AttendanceEntry {
  studentId: string;
  sessionDate: string; // YYYY-MM-DD
  present: boolean;
  /** Séance précise ; absent/null = relevé du jour (rétrocompatible). */
  slotId?: string | null;
}

export interface RecoveryCodeRecord {
  id: string;
  userId: string;
  codeHash: string;
  usedAt: string | null;
  createdAt: string;
}

export interface Repository {
  readonly kind: "postgres" | "memory";

  // Centres & comptes
  createCentre(input: CentreInput): Promise<Centre>;
  /**
   * Centre + admin créés atomiquement (transaction Postgres / rollback
   * mémoire). Lève UniqueViolationError si slug ou e-mail déjà pris.
   */
  createCentreWithAdmin(
    centre: CentreInput,
    admin: Omit<UserInput, "centreId">,
  ): Promise<{ centre: Centre; user: User }>;
  findCentreBySlug(slug: string): Promise<Centre | null>;
  findCentreById(id: string): Promise<Centre | null>;
  listCentres(): Promise<Centre[]>;

  createUser(input: UserInput): Promise<User>;
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  listUsers(centreId: string): Promise<User[]>;
  /** Compte élève lié à une fiche, scopé centre (null si aucun). */
  findUserByStudentId(centreId: string, studentId: string): Promise<User | null>;
  /** Réinitialise le mot de passe d'un compte du centre et coupe ses sessions. */
  setUserPassword(centreId: string, userId: string, passwordHash: string): Promise<boolean>;
  /** Données du seul élève demandé, filtrées centre + studentId partout. */
  getStudentSpace(centreId: string, studentId: string): Promise<StudentSpace | null>;

  createSession(input: SessionInput): Promise<void>;
  findSession(id: string): Promise<Session | null>;
  deleteSession(id: string): Promise<void>;
  /** Met à jour lastSeenAt (throttlé par l'appelant, voir auth.ts). */
  touchSession(id: string, lastSeenAt: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;

  // Codes de récupération (hashés, usage unique)
  /** Remplace tous les codes du compte par les nouveaux hashes. */
  replaceRecoveryCodes(userId: string, codeHashes: string[]): Promise<void>;
  listRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]>;
  /** Consomme un code (atomique) : true si le code était encore valide. */
  consumeRecoveryCode(userId: string, codeHash: string): Promise<boolean>;

  // Données du centre (toujours scopées par centreId ; élèves archivés
  // et paiements soft-deleted exclus)
  getCentreData(centreId: string): Promise<CentreData>;

  createTeacher(centreId: string, input: TeacherInput): Promise<Teacher>;
  deleteTeacher(centreId: string, id: string): Promise<boolean>;

  createGroup(centreId: string, input: GroupInput): Promise<Group>;
  deleteGroup(centreId: string, id: string): Promise<boolean>;

  createStudent(centreId: string, input: StudentInput): Promise<Student>;
  /** Archive l'élève (soft-delete) ; l'historique est conservé. */
  deleteStudent(centreId: string, id: string): Promise<boolean>;
  archiveStudent(centreId: string, id: string): Promise<boolean>;

  createSlot(centreId: string, input: SlotInput): Promise<Slot>;
  deleteSlot(centreId: string, id: string): Promise<boolean>;

  /**
   * Upsert présence : un relevé par étudiant, date et séance (slotId).
   * Sans slotId, comportement historique (un relevé par jour).
   */
  setAttendance(centreId: string, entries: AttendanceEntry[]): Promise<void>;

  /** amount doit être > 0 (sinon Error). monthKey dupliqué → UniqueViolationError. */
  createPayment(centreId: string, input: PaymentInput): Promise<Payment>;
  /**
   * Solde le paiement (amountPaid = amount). No-op (false) si déjà soldé,
   * supprimé ou introuvable : paidOn n'est jamais écrasé silencieusement.
   */
  markPaymentPaid(centreId: string, id: string, paidOn: string): Promise<boolean>;
  /**
   * Enregistre un versement partiel (plafonné au solde). Retourne le
   * paiement à jour, ou null si introuvable/supprimé/déjà soldé/montant ≤ 0.
   */
  recordPartialPayment(
    centreId: string, id: string, amount: number, paidOn: string,
  ): Promise<Payment | null>;
  /** Suppression douce (deletedAt) ; false si déjà supprimé/introuvable. */
  deletePayment(centreId: string, id: string): Promise<boolean>;

  /**
   * Crée une demande. Pour kind "reservation" avec detail.dayDate +
   * detail.time, lève BookingConflictError si le créneau est déjà pris
   * par une réservation active du centre.
   */
  createLead(centreId: string, input: LeadInput): Promise<Lead>;
  setLeadStatus(centreId: string, id: string, status: LeadStatus): Promise<boolean>;
  /**
   * Conversion lead → étudiant inscrit, atomique et scopée : échoue si le
   * lead ou le groupe n'appartiennent pas au centre, ou si déjà converti.
   * Reprend parentName/parentEmail/parentPhone et la date de naissance
   * du détail de la demande quand ils existent.
   */
  convertLead(
    centreId: string, leadId: string, groupId: string | null,
  ): Promise<Student | null>;
}

export const newId = () =>
  globalThis.crypto.randomUUID();

export const nowIso = () => new Date().toISOString();
export const todayIso = () => new Date().toISOString().slice(0, 10);

/** YYYY-MM-DD strict et date réelle (2026-02-30 refusée). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === value;
}
