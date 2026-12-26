/**
 * Implémentation PostgreSQL du repository (Drizzle + pilote Neon serverless,
 * adapté à Vercel). Chaque requête filtre sur centre_id : un admin ne peut
 * jamais lire ni modifier les données d'un autre centre.
 */
import { neon } from "@neondatabase/serverless";
import { and, eq, sql } from "drizzle-orm";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import type {
  Centre, CentreData, Group, Lead, LeadStatus, Payment, Role, Session,
  Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";
import { todayIso, type Repository } from "./repository";
import * as schema from "./schema";

type Db = NeonHttpDatabase<typeof schema>;

const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : d);

export class PostgresRepository implements Repository {
  readonly kind = "postgres" as const;
  private db: Db;

  constructor(databaseUrl: string) {
    this.db = drizzle(neon(databaseUrl), { schema });
  }

  async createCentre(input: Omit<Centre, "id" | "createdAt">): Promise<Centre> {
    const [row] = await this.db.insert(schema.centres).values(input).returning();
    return { ...row, createdAt: iso(row.createdAt) };
  }
  async findCentreBySlug(slug: string) {
    const [row] = await this.db.select().from(schema.centres)
      .where(eq(schema.centres.slug, slug)).limit(1);
    return row ? { ...row, createdAt: iso(row.createdAt) } : null;
  }
  async findCentreById(id: string) {
    const [row] = await this.db.select().from(schema.centres)
      .where(eq(schema.centres.id, id)).limit(1);
    return row ? { ...row, createdAt: iso(row.createdAt) } : null;
  }
  async listCentres() {
    const rows = await this.db.select().from(schema.centres);
    return rows.map((r) => ({ ...r, createdAt: iso(r.createdAt) }));
  }

  async createUser(input: Omit<User, "id" | "createdAt">): Promise<User> {
    const [row] = await this.db.insert(schema.users).values(input).returning();
    return { ...row, role: row.role as Role, createdAt: iso(row.createdAt) };
  }
  async findUserByEmail(email: string) {
    const [row] = await this.db.select().from(schema.users)
      .where(eq(schema.users.email, email.toLowerCase())).limit(1);
    return row ? { ...row, role: row.role as Role, createdAt: iso(row.createdAt) } : null;
  }
  async findUserById(id: string) {
    const [row] = await this.db.select().from(schema.users)
      .where(eq(schema.users.id, id)).limit(1);
    return row ? { ...row, role: row.role as Role, createdAt: iso(row.createdAt) } : null;
  }
  async listUsers(centreId: string) {
    const rows = await this.db.select().from(schema.users)
      .where(eq(schema.users.centreId, centreId));
    return rows.map((r) => ({ ...r, role: r.role as Role, createdAt: iso(r.createdAt) }));
  }

  async findUserByStudentId(centreId: string, studentId: string) {
    const [row] = await this.db.select().from(schema.users).where(and(
      eq(schema.users.centreId, centreId),
      eq(schema.users.studentId, studentId))).limit(1);
    return row ? { ...row, role: row.role as Role, createdAt: iso(row.createdAt) } : null;
  }
  async setUserPassword(centreId: string, userId: string, passwordHash: string) {
    const rows = await this.db.update(schema.users).set({ passwordHash }).where(and(
      eq(schema.users.id, userId), eq(schema.users.centreId, centreId))).returning();
    if (rows.length === 0) return false;
    await this.db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    return true;
  }
  async getStudentSpace(centreId: string, studentId: string): Promise<StudentSpace | null> {
    const [student] = await this.db.select().from(schema.students).where(and(
      eq(schema.students.id, studentId),
      eq(schema.students.centreId, centreId))).limit(1);
    if (!student) return null;
    let group = null, teacher = null, slots: Slot[] = [];
    if (student.groupId) {
      const [g] = await this.db.select().from(schema.groups).where(and(
        eq(schema.groups.id, student.groupId),
        eq(schema.groups.centreId, centreId))).limit(1);
      group = g ?? null;
      if (group) {
        slots = await this.db.select().from(schema.slots).where(and(
          eq(schema.slots.groupId, group.id),
          eq(schema.slots.centreId, centreId)));
        if (group.teacherId) {
          const [t] = await this.db.select().from(schema.teachers).where(and(
            eq(schema.teachers.id, group.teacherId),
            eq(schema.teachers.centreId, centreId))).limit(1);
          teacher = t ?? null;
        }
      }
    }
    const [attendance, payments] = await Promise.all([
      this.db.select().from(schema.attendance).where(and(
        eq(schema.attendance.studentId, studentId),
        eq(schema.attendance.centreId, centreId))),
      this.db.select().from(schema.payments).where(and(
        eq(schema.payments.studentId, studentId),
        eq(schema.payments.centreId, centreId))),
    ]);
    return {
      student: { ...student, source: student.source as Student["source"] },
      group, teacher, slots, attendance,
      payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    };
  }

  async createSession(input: Session) {
    await this.db.insert(schema.sessions).values({
      id: input.id, userId: input.userId,
      expiresAt: new Date(input.expiresAt), createdAt: new Date(input.createdAt),
    });
  }
  async findSession(id: string) {
    const [row] = await this.db.select().from(schema.sessions)
      .where(eq(schema.sessions.id, id)).limit(1);
    return row ? { id: row.id, userId: row.userId,
      expiresAt: iso(row.expiresAt), createdAt: iso(row.createdAt) } : null;
  }
  async deleteSession(id: string) {
    await this.db.delete(schema.sessions).where(eq(schema.sessions.id, id));
  }

  async getCentreData(centreId: string): Promise<CentreData> {
    const [teachers, groups, students, slots, attendance, payments, leads] =
      await Promise.all([
        this.db.select().from(schema.teachers).where(eq(schema.teachers.centreId, centreId)),
        this.db.select().from(schema.groups).where(eq(schema.groups.centreId, centreId)),
        this.db.select().from(schema.students).where(eq(schema.students.centreId, centreId)),
        this.db.select().from(schema.slots).where(eq(schema.slots.centreId, centreId)),
        this.db.select().from(schema.attendance).where(eq(schema.attendance.centreId, centreId)),
        this.db.select().from(schema.payments).where(eq(schema.payments.centreId, centreId)),
        this.db.select().from(schema.leads).where(eq(schema.leads.centreId, centreId)),
      ]);
    return {
      teachers,
      groups,
      students: students.map((s) => ({ ...s, source: s.source as Student["source"] })),
      slots,
      attendance,
      payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      leads: leads.map((l) => ({ ...l, kind: l.kind as Lead["kind"],
        status: l.status as LeadStatus, createdAt: iso(l.createdAt) })),
    };
  }

  async createTeacher(centreId: string, input: Omit<Teacher, "id" | "centreId">) {
    const [row] = await this.db.insert(schema.teachers)
      .values({ ...input, centreId }).returning();
    return row;
  }
  async deleteTeacher(centreId: string, id: string) {
    const rows = await this.db.delete(schema.teachers).where(and(
      eq(schema.teachers.id, id), eq(schema.teachers.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createGroup(centreId: string, input: Omit<Group, "id" | "centreId">) {
    const [row] = await this.db.insert(schema.groups)
      .values({ ...input, centreId }).returning();
    return row;
  }
  async deleteGroup(centreId: string, id: string) {
    const rows = await this.db.delete(schema.groups).where(and(
      eq(schema.groups.id, id), eq(schema.groups.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createStudent(centreId: string, input: Omit<Student, "id" | "centreId">) {
    const [row] = await this.db.insert(schema.students)
      .values({ ...input, centreId }).returning();
    return { ...row, source: row.source as Student["source"] };
  }
  async deleteStudent(centreId: string, id: string) {
    const rows = await this.db.delete(schema.students).where(and(
      eq(schema.students.id, id), eq(schema.students.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createSlot(centreId: string, input: Omit<Slot, "id" | "centreId">) {
    const [row] = await this.db.insert(schema.slots)
      .values({ ...input, centreId }).returning();
    return row;
  }
  async deleteSlot(centreId: string, id: string) {
    const rows = await this.db.delete(schema.slots).where(and(
      eq(schema.slots.id, id), eq(schema.slots.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async setAttendance(
    centreId: string,
    entries: { studentId: string; sessionDate: string; present: boolean }[],
  ) {
    if (entries.length === 0) return;
    // Isolation : ne garder que les étudiants du centre.
    const centreStudents = await this.db.select({ id: schema.students.id })
      .from(schema.students).where(eq(schema.students.centreId, centreId));
    const valid = new Set(centreStudents.map((s) => s.id));
    const rows = entries.filter((e) => valid.has(e.studentId))
      .map((e) => ({ centreId, ...e }));
    if (rows.length === 0) return;
    await this.db.insert(schema.attendance).values(rows).onConflictDoUpdate({
      target: [schema.attendance.studentId, schema.attendance.sessionDate],
      set: { present: sql`excluded.present` },
    });
  }

  async createPayment(centreId: string, input: Omit<Payment, "id" | "centreId">) {
    const [row] = await this.db.insert(schema.payments).values({
      ...input, centreId, amount: String(input.amount),
    }).returning();
    return { ...row, amount: Number(row.amount) };
  }
  async markPaymentPaid(centreId: string, id: string, paidOn: string) {
    const rows = await this.db.update(schema.payments).set({ paidOn }).where(and(
      eq(schema.payments.id, id), eq(schema.payments.centreId, centreId))).returning();
    return rows.length > 0;
  }
  async deletePayment(centreId: string, id: string) {
    const rows = await this.db.delete(schema.payments).where(and(
      eq(schema.payments.id, id), eq(schema.payments.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createLead(centreId: string, input: Omit<Lead, "id" | "centreId" | "createdAt">) {
    const [row] = await this.db.insert(schema.leads)
      .values({ ...input, centreId }).returning();
    return { ...row, kind: row.kind as Lead["kind"],
      status: row.status as LeadStatus, createdAt: iso(row.createdAt) };
  }
  async setLeadStatus(centreId: string, id: string, status: LeadStatus) {
    const rows = await this.db.update(schema.leads).set({ status }).where(and(
      eq(schema.leads.id, id), eq(schema.leads.centreId, centreId))).returning();
    return rows.length > 0;
  }
  async convertLead(centreId: string, leadId: string, groupId: string | null) {
    const [lead] = await this.db.select().from(schema.leads).where(and(
      eq(schema.leads.id, leadId), eq(schema.leads.centreId, centreId))).limit(1);
    if (!lead || lead.status === "converti") return null;
    if (groupId !== null) {
      const [group] = await this.db.select({ id: schema.groups.id })
        .from(schema.groups).where(and(
          eq(schema.groups.id, groupId), eq(schema.groups.centreId, centreId))).limit(1);
      if (!group) return null;
    }
    const student = await this.createStudent(centreId, {
      name: lead.studentName, groupId, phone: lead.phone,
      enrolledOn: todayIso(),
      source: lead.kind as Student["source"], // test | reservation | inscription
    });
    await this.db.update(schema.leads)
      .set({ status: "converti", convertedStudentId: student.id })
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.centreId, centreId)));
    return student;
  }
}
