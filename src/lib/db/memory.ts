/**
 * Implémentation mémoire du repository : mode démo local (sans
 * DATABASE_URL, clairement étiqueté dans l'interface) et tests.
 * Les données vivent le temps du processus — rien n'est persisté.
 * Mêmes invariants que Postgres : unicités (slug, e-mail, créneau de
 * réservation, mensualité), soft-deletes, archivage.
 */
import { toCentimes } from "../domain/kalima";
import type {
  Attendance, Centre, CentreData, Group, Lead, LeadStatus, Payment,
  Session, Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";
import {
  BookingConflictError, newId, nowIso, todayIso, UniqueViolationError,
  type AttendanceEntry, type CentreInput, type GroupInput, type LeadInput,
  type PaymentInput, type RecoveryCodeRecord, type Repository,
  type SessionInput, type SlotInput, type StudentInput, type TeacherInput,
  type UserInput,
} from "./repository";

export class MemoryRepository implements Repository {
  readonly kind = "memory" as const;
  centres = new Map<string, Centre>();
  users = new Map<string, User>();
  sessions = new Map<string, Session>();
  recoveryCodes: RecoveryCodeRecord[] = [];
  teachers: Teacher[] = [];
  groups: Group[] = [];
  students: Student[] = [];
  slots: Slot[] = [];
  attendance: Attendance[] = [];
  payments: Payment[] = [];
  leads: Lead[] = [];

  async createCentre(input: CentreInput): Promise<Centre> {
    if ([...this.centres.values()].some((c) => c.slug === input.slug)) {
      throw new UniqueViolationError("centres_slug_unique");
    }
    const now = nowIso();
    const centre: Centre = { ...input, id: newId(), createdAt: now, updatedAt: now };
    this.centres.set(centre.id, centre);
    return centre;
  }
  async createCentreWithAdmin(
    centreInput: CentreInput, admin: Omit<UserInput, "centreId">,
  ) {
    // Vérifications avant toute écriture + rollback si l'admin échoue :
    // jamais de centre orphelin sans compte.
    if (await this.findUserByEmail(admin.email)) {
      throw new UniqueViolationError("users_email_unique");
    }
    const centre = await this.createCentre(centreInput);
    try {
      const user = await this.createUser({ ...admin, centreId: centre.id });
      return { centre, user };
    } catch (err) {
      this.centres.delete(centre.id);
      throw err;
    }
  }
  async findCentreBySlug(slug: string) {
    return [...this.centres.values()].find((c) => c.slug === slug) ?? null;
  }
  async findCentreById(id: string) { return this.centres.get(id) ?? null; }
  async listCentres() { return [...this.centres.values()]; }

  async createUser(input: UserInput): Promise<User> {
    const email = input.email.toLowerCase();
    if ([...this.users.values()].some((u) => u.email.toLowerCase() === email)) {
      throw new UniqueViolationError("users_email_unique");
    }
    if (input.studentId && [...this.users.values()]
      .some((u) => u.studentId === input.studentId)) {
      throw new UniqueViolationError("users_student_id_unique");
    }
    const now = nowIso();
    const user: User = { ...input, email, id: newId(), createdAt: now, updatedAt: now };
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
    user.updatedAt = nowIso();
    await this.deleteUserSessions(userId);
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
        (p) => p.studentId === studentId && p.centreId === centreId && !p.deletedAt)
        .map((p) => ({ ...p })),
    };
  }

  async createSession(input: SessionInput) {
    this.sessions.set(input.id, {
      ...input, lastSeenAt: input.lastSeenAt ?? input.createdAt,
    });
  }
  async findSession(id: string) { return this.sessions.get(id) ?? null; }
  async deleteSession(id: string) { this.sessions.delete(id); }
  async touchSession(id: string, lastSeenAt: string) {
    const session = this.sessions.get(id);
    if (session) session.lastSeenAt = lastSeenAt;
  }
  async deleteUserSessions(userId: string) {
    for (const [id, s] of this.sessions) {
      if (s.userId === userId) this.sessions.delete(id);
    }
  }

  async replaceRecoveryCodes(userId: string, codeHashes: string[]) {
    this.recoveryCodes = this.recoveryCodes.filter((c) => c.userId !== userId);
    for (const codeHash of codeHashes) {
      this.recoveryCodes.push({
        id: newId(), userId, codeHash, usedAt: null, createdAt: nowIso(),
      });
    }
  }
  async listRecoveryCodes(userId: string) {
    return this.recoveryCodes.filter((c) => c.userId === userId)
      .map((c) => ({ ...c }));
  }
  async consumeRecoveryCode(userId: string, codeHash: string) {
    const row = this.recoveryCodes.find(
      (c) => c.userId === userId && c.codeHash === codeHash && !c.usedAt);
    if (!row) return false;
    row.usedAt = nowIso();
    return true;
  }

  async getCentreData(centreId: string): Promise<CentreData> {
    const scoped = <T extends { centreId: string }>(rows: T[]) =>
      rows.filter((r) => r.centreId === centreId).map((r) => ({ ...r }));
    return {
      teachers: scoped(this.teachers),
      groups: scoped(this.groups),
      students: scoped(this.students.filter((s) => !s.archivedAt)),
      slots: scoped(this.slots),
      attendance: scoped(this.attendance),
      payments: scoped(this.payments.filter((p) => !p.deletedAt)),
      leads: scoped(this.leads),
    };
  }

  async createTeacher(centreId: string, input: TeacherInput) {
    const now = nowIso();
    const row: Teacher = { ...input, id: newId(), centreId, createdAt: now, updatedAt: now };
    this.teachers.push(row); return row;
  }
  async deleteTeacher(centreId: string, id: string) {
    const before = this.teachers.length;
    this.teachers = this.teachers.filter((t) => !(t.id === id && t.centreId === centreId));
    return this.teachers.length < before;
  }

  async createGroup(centreId: string, input: GroupInput) {
    const now = nowIso();
    const row: Group = {
      ...input, monthlyFee: input.monthlyFee ?? null,
      id: newId(), centreId, createdAt: now, updatedAt: now,
    };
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

  async createStudent(centreId: string, input: StudentInput) {
    const now = nowIso();
    const row: Student = {
      parentName: "", parentPhone: "", parentEmail: "",
      birthdate: null, archivedAt: null,
      ...input, id: newId(), centreId, createdAt: now, updatedAt: now,
    };
    this.students.push(row); return row;
  }
  async archiveStudent(centreId: string, id: string) {
    const row = this.students.find((s) => s.id === id && s.centreId === centreId);
    if (!row || row.archivedAt) return false;
    row.archivedAt = nowIso();
    row.updatedAt = row.archivedAt;
    return true;
  }
  async deleteStudent(centreId: string, id: string) {
    return this.archiveStudent(centreId, id);
  }

  async createSlot(centreId: string, input: SlotInput) {
    const row: Slot = { ...input, id: newId(), centreId };
    this.slots.push(row); return row;
  }
  async deleteSlot(centreId: string, id: string) {
    const before = this.slots.length;
    this.slots = this.slots.filter((s) => !(s.id === id && s.centreId === centreId));
    return this.slots.length < before;
  }

  async setAttendance(centreId: string, entries: AttendanceEntry[]) {
    const validIds = new Set(
      this.students.filter((s) => s.centreId === centreId).map((s) => s.id));
    const validSlots = new Set(
      this.slots.filter((s) => s.centreId === centreId).map((s) => s.id));
    for (const e of entries) {
      if (!validIds.has(e.studentId)) continue; // isolation : ignorer l'étranger
      const slotId = e.slotId ?? null;
      if (slotId !== null && !validSlots.has(slotId)) continue;
      const existing = this.attendance.find(
        (a) => a.centreId === centreId && a.studentId === e.studentId &&
          a.sessionDate === e.sessionDate && (a.slotId ?? null) === slotId);
      if (existing) existing.present = e.present;
      else {
        this.attendance.push({
          id: newId(), centreId, studentId: e.studentId,
          sessionDate: e.sessionDate, present: e.present, slotId,
        });
      }
    }
  }

  async createPayment(centreId: string, input: PaymentInput) {
    if (!(input.amount > 0)) throw new Error("Montant invalide : doit être > 0.");
    const monthKey = input.monthKey ?? null;
    if (monthKey !== null && this.payments.some((p) =>
      p.centreId === centreId && p.studentId === input.studentId &&
      p.monthKey === monthKey)) {
      throw new UniqueViolationError("payments_student_month_uq");
    }
    const now = nowIso();
    const amountPaid = input.amountPaid ??
      (input.paidOn ? input.amount : 0);
    const row: Payment = {
      ...input, amountPaid, monthKey, deletedAt: input.deletedAt ?? null,
      id: newId(), centreId, createdAt: now, updatedAt: now,
    };
    this.payments.push(row); return row;
  }
  async markPaymentPaid(centreId: string, id: string, paidOn: string) {
    const row = this.payments.find((p) => p.id === id && p.centreId === centreId);
    if (!row || row.deletedAt) return false;
    if (toCentimes(row.amountPaid) >= toCentimes(row.amount)) return false;
    row.amountPaid = row.amount;
    row.paidOn = row.paidOn ?? paidOn;
    row.updatedAt = nowIso();
    return true;
  }
  async recordPartialPayment(
    centreId: string, id: string, amount: number, paidOn: string,
  ) {
    if (!(amount > 0)) return null;
    const row = this.payments.find((p) => p.id === id && p.centreId === centreId);
    if (!row || row.deletedAt) return null;
    const balanceC = toCentimes(row.amount) - toCentimes(row.amountPaid);
    if (balanceC <= 0) return null;
    const addC = Math.min(toCentimes(amount), balanceC);
    row.amountPaid = (toCentimes(row.amountPaid) + addC) / 100;
    if (toCentimes(row.amountPaid) >= toCentimes(row.amount)) {
      row.paidOn = row.paidOn ?? paidOn;
    }
    row.updatedAt = nowIso();
    return { ...row };
  }
  async deletePayment(centreId: string, id: string) {
    const row = this.payments.find((p) => p.id === id && p.centreId === centreId);
    if (!row || row.deletedAt) return false;
    row.deletedAt = nowIso();
    row.updatedAt = row.deletedAt;
    return true;
  }

  async createLead(centreId: string, input: LeadInput) {
    if (input.kind === "reservation" && input.status !== "archive") {
      const { dayDate, time } = input.detail;
      if (typeof dayDate === "string" && typeof time === "string") {
        const clash = this.leads.some((l) =>
          l.centreId === centreId && l.kind === "reservation" &&
          l.status !== "archive" &&
          l.detail.dayDate === dayDate && l.detail.time === time);
        if (clash) throw new BookingConflictError();
      }
    }
    const now = nowIso();
    const row: Lead = { ...input, id: newId(), centreId, createdAt: now, updatedAt: now };
    this.leads.push(row); return row;
  }
  async setLeadStatus(centreId: string, id: string, status: LeadStatus) {
    const row = this.leads.find((l) => l.id === id && l.centreId === centreId);
    if (!row) return false;
    row.status = status;
    row.updatedAt = nowIso();
    return true;
  }
  async convertLead(centreId: string, leadId: string, groupId: string | null) {
    const lead = this.leads.find((l) => l.id === leadId && l.centreId === centreId);
    if (!lead || lead.status === "converti") return null;
    if (groupId !== null &&
        !this.groups.some((g) => g.id === groupId && g.centreId === centreId)) {
      return null;
    }
    const birth = lead.detail.birthDate ?? lead.detail.birthdate;
    const student = await this.createStudent(centreId, {
      name: lead.studentName, groupId,
      phone: lead.phone, enrolledOn: todayIso(),
      source: lead.kind, // test | reservation | inscription
      parentName: lead.parentName,
      parentPhone: lead.parentName ? lead.phone : "",
      parentEmail: lead.email,
      birthdate: typeof birth === "string" && /^\d{4}-\d{2}-\d{2}$/.test(birth)
        ? birth : null,
    });
    lead.status = "converti";
    lead.convertedStudentId = student.id;
    lead.updatedAt = nowIso();
    return student;
  }
}
