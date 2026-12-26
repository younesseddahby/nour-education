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
}

export interface Session {
  id: string; // sha256 du jeton (le jeton brut ne vit que dans le cookie)
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface Teacher {
  id: string;
  centreId: string;
  name: string;
  languages: string[];
  email: string;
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
}

export interface Student {
  id: string;
  centreId: string;
  name: string;
  groupId: string | null;
  phone: string;
  enrolledOn: string; // YYYY-MM-DD
  source: "manuel" | "test" | "reservation" | "inscription" | "demo";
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
}

export interface Payment {
  id: string;
  centreId: string;
  studentId: string;
  /** Montant toujours saisi par l'utilisateur : aucun tarif imposé. */
  amount: number;
  label: string;
  dueDate: string;
  paidOn: string | null;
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

/** Vue complète d'un centre, utilisée par les moteurs d'alertes/dashboard. */
export interface CentreData {
  teachers: Teacher[];
  groups: Group[];
  students: Student[];
  slots: Slot[];
  attendance: Attendance[];
  payments: Payment[];
  leads: Lead[];
}
