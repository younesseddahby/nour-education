/** Types métier partagés par toutes les couches (domaine, repository, UI). */

export type Role = "admin" | "enseignant" | "eleve";

export interface Centre {
  id: string;
  name: string;
  slug: string;
  city: string;
  description: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  centreId: string;
  email: string;
  name: string;
  role: Role;
  /** Fiche élève liée (rôle eleve uniquement, sinon null). */
  studentId: string | null;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string; // sha256 du jeton (le jeton brut ne vit que dans le cookie)
  userId: string;
  expiresAt: string; // expiration absolue (7 jours)
  createdAt: string;
  /** Dernière activité : expiration d'inactivité à 48 h (voir auth.ts). */
  lastSeenAt: string;
}

export interface Teacher {
  id: string;
  centreId: string;
  name: string;
  languages: string[];
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface Group {
  id: string;
  centreId: string;
  name: string;
  language: string;
  level: string; // A1..C1
  teacherId: string | null;
  room: string;
  capacity: number;
  /** Mensualité du groupe (saisie par l'admin) ; null = pas de génération auto. */
  monthlyFee: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  centreId: string;
  name: string;
  groupId: string | null;
  phone: string;
  enrolledOn: string; // YYYY-MM-DD
  source: "manuel" | "test" | "reservation" | "inscription" | "demo";
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  birthdate: string | null; // YYYY-MM-DD
  /** Archivage doux : non null = élève archivé (exclu de getCentreData). */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Slot {
  id: string;
  centreId: string;
  groupId: string;
  weekday: number; // 0 = lundi … 6 = dimanche
  start: string; // HH:MM
  end: string;
}

export interface Attendance {
  id: string;
  centreId: string;
  studentId: string;
  sessionDate: string; // YYYY-MM-DD
  present: boolean;
  /** Séance précise (plusieurs séances/jour) ; null = relevé du jour. */
  slotId: string | null;
}

export interface Payment {
  id: string;
  centreId: string;
  studentId: string;
  /** Montant toujours saisi par l'utilisateur : aucun tarif imposé. */
  amount: number;
  /** Total déjà versé (paiements partiels) ; 0 ≤ amountPaid ≤ amount. */
  amountPaid: number;
  label: string;
  dueDate: string;
  /** Date du solde complet ; null tant qu'il reste un solde. */
  paidOn: string | null;
  /** "YYYY-MM" si généré depuis la mensualité du groupe (idempotence). */
  monthKey: string | null;
  /** Suppression douce : non null = supprimé (exclu de getCentreData). */
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type LeadKind = "test" | "reservation" | "inscription";
export type LeadStatus = "nouveau" | "contacte" | "converti" | "archive";

export interface Lead {
  id: string;
  centreId: string;
  kind: LeadKind;
  status: LeadStatus;
  studentName: string;
  parentName: string;
  phone: string;
  email: string;
  /** Détail structuré : score/recommandation (test) ou créneau (réservation). */
  detail: Record<string, unknown>;
  reference: string;
  convertedStudentId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Vue strictement limitée d'un élève connecté (espace élève). */
export interface StudentSpace {
  student: Student;
  group: Group | null;
  teacher: Teacher | null;
  slots: Slot[];
  attendance: Attendance[];
  payments: Payment[];
}

/**
 * Vue complète d'un centre, utilisée par les moteurs d'alertes/dashboard.
 * Les élèves archivés et les paiements supprimés (soft-delete) en sont
 * exclus par le repository.
 */
export interface CentreData {
  teachers: Teacher[];
  groups: Group[];
  students: Student[];
  slots: Slot[];
  attendance: Attendance[];
  payments: Payment[];
  leads: Lead[];
}
