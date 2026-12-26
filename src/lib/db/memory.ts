/**
 * Implémentation mémoire du repository : mode démo local (sans
 * DATABASE_URL, clairement étiqueté dans l'interface) et tests.
 * Les données vivent le temps du processus — rien n'est persisté.
 */
import type {
  Attendance, Centre, CentreData, Group, Lead, LeadStatus, Payment,
  Session, Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";
import { newId, nowIso, todayIso, type Repository } from "./repository";

export class MemoryRepository implements Repository {
  readonly kind = "memory" as const;
  centres = new Map<string, Centre>();
  users = new Map<string, User>();
  sessions = new Map<string, Session>();
  teachers: Teacher[] = [];
  groups: Group[] = [];
  students: Student[] = [];
  slots: Slot[] = [];
  attendance: Attendance[] = [];
  payments: Payment[] = [];
  leads: Lead[] = [];

  async createCentre(input: Omit<Centre, "id" | "createdAt">): Promise<Centre> {
    const centre: Centre = { ...input, id: newId(), createdAt: nowIso() };
    this.centres.set(centre.id, centre);
    return centre;
  }
  async findCentreBySlug(slug: string) {
    return [...this.centres.values()].find((c) => c.slug === slug) ?? null;
  }
  async findCentreById(id: string) { return this.centres.get(id) ?? null; }
  async listCentres() { return [...this.centres.values()]; }

  async createUser(input: Omit<User, "id" | "createdAt">): Promise<User> {
    const user: User = { ...input, id: newId(), createdAt: nowIso() };
    this.users.set(user.id, user);
    return user;
  }
  async findUserByEmail(email: string) {
    const needle = email.toLowerCase();
    return [...this.users.values()].find((u) => u.email.toLowerCase() === needle) ?? null;
  }
  async findUserById(id: string) { return this.users.get(id) ?? null; }
  async listUsers(centreId: string) {
    return [...this.users.values()].filter((u) => u.centreId === centreId);
  }

  async findUserByStudentId(centreId: string, studentId: string) {
    return [...this.users.values()].find(
      (u) => u.centreId === centreId && u.studentId === studentId) ?? null;
  }
  async setUserPassword(centreId: string, userId: string, passwordHash: string) {
    const user = this.users.get(userId);
    if (!user || user.centreId !== centreId) return false;
    user.passwordHash = passwordHash;
    for (const [id, s] of this.sessions) {
      if (s.userId === userId) this.sessions.delete(id);
    }
    return true;
  }
  async getStudentSpace(centreId: string, studentId: string): Promise<StudentSpace | null> {
    const student = this.students.find(
      (s) => s.id === studentId && s.centreId === centreId);
    if (!student) return null;
    const group = student.groupId
      ? this.groups.find((g) => g.id === student.groupId && g.centreId === centreId) ?? null
      : null;
    const teacher = group?.teacherId
      ? this.teachers.find((t) => t.id === group.teacherId && t.centreId === centreId) ?? null
      : null;
    return {
      student: { ...student }, group: group ? { ...group } : null,
      teacher: teacher ? { ...teacher } : null,
      slots: group ? this.slots.filter(
        (s) => s.groupId === group.id && s.centreId === centreId).map((s) => ({ ...s })) : [],
      attendance: this.attendance.filter(
        (a) => a.studentId === studentId && a.centreId === centreId).map((a) => ({ ...a })),
      payments: this.payments.filter(
        (p) => p.studentId === studentId && p.centreId === centreId).map((p) => ({ ...p })),
    };
  }

  async createSession(input: Session) { this.sessions.set(input.id, input); }
  async findSession(id: string) { return this.sessions.get(id) ?? null; }
  async deleteSession(id: string) { this.sessions.delete(id); }

  async getCentreData(centreId: string): Promise<CentreData> {
    const scoped = <T extends { centreId: string }>(rows: T[]) =>
      rows.filter((r) => r.centreId === centreId).map((r) => ({ ...r }));
    return {
      teachers: scoped(this.teachers),
      groups: scoped(this.groups),
      students: scoped(this.students),
      slots: scoped(this.slots),
      attendance: scoped(this.attendance),
      payments: scoped(this.payments),
      leads: scoped(this.leads),
    };
  }

  async createTeacher(centreId: string, input: Omit<Teacher, "id" | "centreId">) {
    const row: Teacher = { ...input, id: newId(), centreId };
    this.teachers.push(row); return row;
  }
  async deleteTeacher(centreId: string, id: string) {
    const before = this.teachers.length;
    this.teachers = this.teachers.filter((t) => !(t.id === id && t.centreId === centreId));
    return this.teachers.length < before;
  }

  async createGroup(centreId: string, input: Omit<Group, "id" | "centreId">) {
    const row: Group = { ...input, id: newId(), centreId };
    this.groups.push(row); return row;
  }
  async deleteGroup(centreId: string, id: string) {
    const before = this.groups.length;
    this.groups = this.groups.filter((g) => !(g.id === id && g.centreId === centreId));
    if (this.groups.length === before) return false;
    this.slots = this.slots.filter((s) => !(s.groupId === id && s.centreId === centreId));
    for (const s of this.students) {
      if (s.centreId === centreId && s.groupId === id) s.groupId = null;
    }
    return true;
  }

  async createStudent(centreId: string, input: Omit<Student, "id" | "centreId">) {
    const row: Student = { ...input, id: newId(), centreId };
    this.students.push(row); return row;
  }
  async deleteStudent(centreId: string, id: string) {
    const before = this.students.length;
    this.students = this.students.filter((s) => !(s.id === id && s.centreId === centreId));
    if (this.students.length === before) return false;
    this.attendance = this.attendance.filter(
      (a) => !(a.studentId === id && a.centreId === centreId));
    this.payments = this.payments.filter(
      (p) => !(p.studentId === id && p.centreId === centreId));
    for (const u of this.users.values()) {
      if (u.centreId === centreId && u.studentId === id) u.studentId = null;
    }
    return true;
  }

  async createSlot(centreId: string, input: Omit<Slot, "id" | "centreId">) {
    const row: Slot = { ...input, id: newId(), centreId };
    this.slots.push(row); return row;
  }
  async deleteSlot(centreId: string, id: string) {
    const before = this.slots.length;
    this.slots = this.slots.filter((s) => !(s.id === id && s.centreId === centreId));
    return this.slots.length < before;
  }

  async setAttendance(
    centreId: string,
    entries: { studentId: string; sessionDate: string; present: boolean }[],
  ) {
    const validIds = new Set(
      this.students.filter((s) => s.centreId === centreId).map((s) => s.id));
    for (const e of entries) {
      if (!validIds.has(e.studentId)) continue; // isolation : ignorer l'étranger
      const existing = this.attendance.find(
        (a) => a.centreId === centreId && a.studentId === e.studentId &&
          a.sessionDate === e.sessionDate);
      if (existing) existing.present = e.present;
      else this.attendance.push({ id: newId(), centreId, ...e });
    }
  }

  async createPayment(centreId: string, input: Omit<Payment, "id" | "centreId">) {
    const row: Payment = { ...input, id: newId(), centreId };
    this.payments.push(row); return row;
  }
  async markPaymentPaid(centreId: string, id: string, paidOn: string) {
    const row = this.payments.find((p) => p.id === id && p.centreId === centreId);
    if (!row) return false;
    row.paidOn = paidOn; return true;
  }
  async deletePayment(centreId: string, id: string) {
    const before = this.payments.length;
    this.payments = this.payments.filter((p) => !(p.id === id && p.centreId === centreId));
    return this.payments.length < before;
  }

  async createLead(centreId: string, input: Omit<Lead, "id" | "centreId" | "createdAt">) {
    const row: Lead = { ...input, id: newId(), centreId, createdAt: nowIso() };
    this.leads.push(row); return row;
  }
  async setLeadStatus(centreId: string, id: string, status: LeadStatus) {
    const row = this.leads.find((l) => l.id === id && l.centreId === centreId);
    if (!row) return false;
    row.status = status; return true;
  }
  async convertLead(centreId: string, leadId: string, groupId: string | null) {
    const lead = this.leads.find((l) => l.id === leadId && l.centreId === centreId);
    if (!lead || lead.status === "converti") return null;
    if (groupId !== null &&
        !this.groups.some((g) => g.id === groupId && g.centreId === centreId)) {
      return null;
    }
    const student: Student = {
      id: newId(), centreId, name: lead.studentName, groupId,
      phone: lead.phone, enrolledOn: todayIso(),
      source: lead.kind, // test | reservation | inscription
    };
    this.students.push(student);
    lead.status = "converti";
    lead.convertedStudentId = student.id;
    return student;
  }
}
