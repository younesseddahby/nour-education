/**
 * Interface repository : les services métier ne parlent qu'à cette
 * interface. Deux implémentations :
 *  - PostgresRepository (Drizzle + Neon) quand DATABASE_URL est définie ;
 *  - MemoryRepository (démo locale étiquetée + tests d'isolation).
 * Règle d'isolation : TOUTE méthode de données métier prend centreId et
 * ne touche jamais une ligne d'un autre centre.
 */
import type {
  Centre, CentreData, Group, Lead, LeadStatus, Payment,
  Session, Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";

export interface Repository {
  readonly kind: "postgres" | "memory";

  // Centres & comptes
  createCentre(input: Omit<Centre, "id" | "createdAt">): Promise<Centre>;
  findCentreBySlug(slug: string): Promise<Centre | null>;
  findCentreById(id: string): Promise<Centre | null>;
  listCentres(): Promise<Centre[]>;

  createUser(input: Omit<User, "id" | "createdAt">): Promise<User>;
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  listUsers(centreId: string): Promise<User[]>;
  /** Compte élève lié à une fiche, scopé centre (null si aucun). */
  findUserByStudentId(centreId: string, studentId: string): Promise<User | null>;
  /** Réinitialise le mot de passe d'un compte du centre et coupe ses sessions. */
  setUserPassword(centreId: string, userId: string, passwordHash: string): Promise<boolean>;
  /** Données du seul élève demandé, filtrées centre + studentId partout. */
  getStudentSpace(centreId: string, studentId: string): Promise<StudentSpace | null>;

  createSession(input: Session): Promise<void>;
  findSession(id: string): Promise<Session | null>;
  deleteSession(id: string): Promise<void>;

  // Données du centre (toujours scopées par centreId)
  getCentreData(centreId: string): Promise<CentreData>;

  createTeacher(centreId: string, input: Omit<Teacher, "id" | "centreId">): Promise<Teacher>;
  deleteTeacher(centreId: string, id: string): Promise<boolean>;

  createGroup(centreId: string, input: Omit<Group, "id" | "centreId">): Promise<Group>;
  deleteGroup(centreId: string, id: string): Promise<boolean>;

  createStudent(centreId: string, input: Omit<Student, "id" | "centreId">): Promise<Student>;
  deleteStudent(centreId: string, id: string): Promise<boolean>;

  createSlot(centreId: string, input: Omit<Slot, "id" | "centreId">): Promise<Slot>;
  deleteSlot(centreId: string, id: string): Promise<boolean>;

  /** Upsert présence pour une séance (un relevé par étudiant et par date). */
  setAttendance(
    centreId: string,
    entries: { studentId: string; sessionDate: string; present: boolean }[],
  ): Promise<void>;

  createPayment(centreId: string, input: Omit<Payment, "id" | "centreId">): Promise<Payment>;
  markPaymentPaid(centreId: string, id: string, paidOn: string): Promise<boolean>;
  deletePayment(centreId: string, id: string): Promise<boolean>;

  createLead(centreId: string, input: Omit<Lead, "id" | "centreId" | "createdAt">): Promise<Lead>;
  setLeadStatus(centreId: string, id: string, status: LeadStatus): Promise<boolean>;
  /**
   * Conversion lead → étudiant inscrit, atomique et scopée : échoue si le
   * lead ou le groupe n'appartiennent pas au centre, ou si déjà converti.
   */
  convertLead(
    centreId: string, leadId: string, groupId: string | null,
  ): Promise<Student | null>;
}

export const newId = () =>
  globalThis.crypto.randomUUID();

export const nowIso = () => new Date().toISOString();
export const todayIso = () => new Date().toISOString().slice(0, 10);
