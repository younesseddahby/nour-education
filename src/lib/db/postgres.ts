/**
 * Implémentation PostgreSQL du repository (Drizzle + pilote Neon serverless,
 * adapté à Vercel). Chaque requête filtre sur centre_id : un admin ne peut
 * jamais lire ni modifier les données d'un autre centre.
 */
import { neon } from "@neondatabase/serverless";
import { and, eq, isNull, sql } from "drizzle-orm";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import type {
  Attendance, Centre, CentreData, Group, Lead, LeadStatus, Payment, Role,
  Session, Slot, Student, StudentSpace, Teacher, User,
} from "../domain/types";
import {
  BookingConflictError, isUniqueViolation, newId, todayIso,
  UniqueViolationError, type AttendanceEntry, type CentreInput,
  type GroupInput, type LeadInput, type PaymentInput,
  type RecoveryCodeRecord, type Repository, type SessionInput,
  type SlotInput, type StudentInput, type TeacherInput, type UserInput,
} from "./repository";
import * as schema from "./schema";

type Db = NeonHttpDatabase<typeof schema>;

const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : d);
const isoOrNull = (d: Date | string | null) => (d === null ? null : iso(d));

type CentreRow = typeof schema.centres.$inferSelect;
type UserRow = typeof schema.users.$inferSelect;
type TeacherRow = typeof schema.teachers.$inferSelect;
type GroupRow = typeof schema.groups.$inferSelect;
type StudentRow = typeof schema.students.$inferSelect;
type PaymentRow = typeof schema.payments.$inferSelect;
type LeadRow = typeof schema.leads.$inferSelect;
type AttendanceRow = typeof schema.attendance.$inferSelect;

const mapCentre = (r: CentreRow): Centre => ({
  ...r, createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapUser = (r: UserRow): User => ({
  ...r, role: r.role as Role,
  createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapTeacher = (r: TeacherRow): Teacher => ({
  ...r, createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapGroup = (r: GroupRow): Group => ({
  ...r,
  monthlyFee: r.monthlyFee === null ? null : Number(r.monthlyFee),
  createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapStudent = (r: StudentRow): Student => ({
  ...r, source: r.source as Student["source"],
  archivedAt: isoOrNull(r.archivedAt),
  createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapPayment = (r: PaymentRow): Payment => ({
  ...r, amount: Number(r.amount), amountPaid: Number(r.amountPaid),
  deletedAt: isoOrNull(r.deletedAt),
  createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapLead = (r: LeadRow): Lead => ({
  ...r, kind: r.kind as Lead["kind"], status: r.status as LeadStatus,
  createdAt: iso(r.createdAt), updatedAt: iso(r.updatedAt),
});
const mapAttendance = (r: AttendanceRow): Attendance => ({
  id: r.id, centreId: r.centreId, studentId: r.studentId,
  sessionDate: r.sessionDate, present: r.present, slotId: r.slotId,
});

/** Relève les violations d'unicité Postgres en erreurs du domaine. */
function rethrowUnique(err: unknown, booking = false): never {
  if (isUniqueViolation(err)) {
    const message = String(
      (err as { message?: string })?.message ?? "") +
      String((err as { cause?: { message?: string } })?.cause?.message ?? "");
    if (booking || message.includes("leads_booking_slot_uq")) {
      throw new BookingConflictError();
    }
    const match = message.match(/"([a-z0-9_]+)"/i);
    throw new UniqueViolationError(match?.[1] ?? "unique");
  }
  throw err;
}

export class PostgresRepository implements Repository {
  readonly kind = "postgres" as const;
  private db: Db;

  constructor(databaseUrl: string) {
    this.db = drizzle(neon(databaseUrl), { schema });
  }

  async createCentre(input: CentreInput): Promise<Centre> {
    try {
      const [row] = await this.db.insert(schema.centres).values(input).returning();
      return mapCentre(row);
    } catch (err) { rethrowUnique(err); }
  }
  async createCentreWithAdmin(
    centreInput: CentreInput, admin: Omit<UserInput, "centreId">,
  ) {
    // db.batch Neon = une seule transaction HTTP : centre et admin sont
    // créés ensemble ou pas du tout (ids pré-générés pour la FK).
    const centreId = newId();
    try {
      const [centreRows, userRows] = await this.db.batch([
        this.db.insert(schema.centres)
          .values({ ...centreInput, id: centreId }).returning(),
        this.db.insert(schema.users).values({
          ...admin, id: newId(), centreId,
          email: admin.email.toLowerCase(),
        }).returning(),
      ]);
      return { centre: mapCentre(centreRows[0]), user: mapUser(userRows[0]) };
    } catch (err) { rethrowUnique(err); }
  }
  async findCentreBySlug(slug: string) {
    const [row] = await this.db.select().from(schema.centres)
      .where(eq(schema.centres.slug, slug)).limit(1);
    return row ? mapCentre(row) : null;
  }
  async findCentreById(id: string) {
    const [row] = await this.db.select().from(schema.centres)
      .where(eq(schema.centres.id, id)).limit(1);
    return row ? mapCentre(row) : null;
  }
  async listCentres() {
    const rows = await this.db.select().from(schema.centres);
    return rows.map(mapCentre);
  }

  async createUser(input: UserInput): Promise<User> {
    try {
      const [row] = await this.db.insert(schema.users)
        .values({ ...input, email: input.email.toLowerCase() }).returning();
      return mapUser(row);
    } catch (err) { rethrowUnique(err); }
  }
  async findUserByEmail(email: string) {
    const [row] = await this.db.select().from(schema.users)
      .where(eq(schema.users.email, email.toLowerCase())).limit(1);
    return row ? mapUser(row) : null;
  }
  async findUserById(id: string) {
    const [row] = await this.db.select().from(schema.users)
      .where(eq(schema.users.id, id)).limit(1);
    return row ? mapUser(row) : null;
  }
  async listUsers(centreId: string) {
    const rows = await this.db.select().from(schema.users)
      .where(eq(schema.users.centreId, centreId));
    return rows.map(mapUser);
  }

  async findUserByStudentId(centreId: string, studentId: string) {
    const [row] = await this.db.select().from(schema.users).where(and(
      eq(schema.users.centreId, centreId),
      eq(schema.users.studentId, studentId))).limit(1);
    return row ? mapUser(row) : null;
  }
  async setUserPassword(centreId: string, userId: string, passwordHash: string) {
    const rows = await this.db.update(schema.users)
      .set({ passwordHash, updatedAt: new Date() }).where(and(
        eq(schema.users.id, userId), eq(schema.users.centreId, centreId))).returning();
    if (rows.length === 0) return false;
    await this.deleteUserSessions(userId);
    return true;
  }
  async getStudentSpace(centreId: string, studentId: string): Promise<StudentSpace | null> {
    const [student] = await this.db.select().from(schema.students).where(and(
      eq(schema.students.id, studentId),
      eq(schema.students.centreId, centreId))).limit(1);
    if (!student) return null;
    let group: Group | null = null, teacher: Teacher | null = null;
    let slots: Slot[] = [];
    if (student.groupId) {
      const [g] = await this.db.select().from(schema.groups).where(and(
        eq(schema.groups.id, student.groupId),
        eq(schema.groups.centreId, centreId))).limit(1);
      group = g ? mapGroup(g) : null;
      if (group) {
        slots = await this.db.select().from(schema.slots).where(and(
          eq(schema.slots.groupId, group.id),
          eq(schema.slots.centreId, centreId)));
        if (group.teacherId) {
          const [t] = await this.db.select().from(schema.teachers).where(and(
            eq(schema.teachers.id, group.teacherId),
            eq(schema.teachers.centreId, centreId))).limit(1);
          teacher = t ? mapTeacher(t) : null;
        }
      }
    }
    const [attendance, payments] = await Promise.all([
      this.db.select().from(schema.attendance).where(and(
        eq(schema.attendance.studentId, studentId),
        eq(schema.attendance.centreId, centreId))),
      this.db.select().from(schema.payments).where(and(
        eq(schema.payments.studentId, studentId),
        eq(schema.payments.centreId, centreId),
        isNull(schema.payments.deletedAt))),
    ]);
    return {
      student: mapStudent(student), group, teacher, slots,
      attendance: attendance.map(mapAttendance),
      payments: payments.map(mapPayment),
    };
  }

  async createSession(input: SessionInput) {
    await this.db.insert(schema.sessions).values({
      id: input.id, userId: input.userId,
      expiresAt: new Date(input.expiresAt),
      createdAt: new Date(input.createdAt),
      lastSeenAt: new Date(input.lastSeenAt ?? input.createdAt),
    });
  }
  async findSession(id: string): Promise<Session | null> {
    const [row] = await this.db.select().from(schema.sessions)
      .where(eq(schema.sessions.id, id)).limit(1);
    return row ? {
      id: row.id, userId: row.userId,
      expiresAt: iso(row.expiresAt), createdAt: iso(row.createdAt),
      lastSeenAt: iso(row.lastSeenAt),
    } : null;
  }
  async deleteSession(id: string) {
    await this.db.delete(schema.sessions).where(eq(schema.sessions.id, id));
  }
  async touchSession(id: string, lastSeenAt: string) {
    await this.db.update(schema.sessions)
      .set({ lastSeenAt: new Date(lastSeenAt) })
      .where(eq(schema.sessions.id, id));
  }
  async deleteUserSessions(userId: string) {
    await this.db.delete(schema.sessions)
      .where(eq(schema.sessions.userId, userId));
  }

  async replaceRecoveryCodes(userId: string, codeHashes: string[]) {
    const queries = [
      this.db.delete(schema.recoveryCodes)
        .where(eq(schema.recoveryCodes.userId, userId)),
      ...(codeHashes.length > 0
        ? [this.db.insert(schema.recoveryCodes)
            .values(codeHashes.map((codeHash) => ({ userId, codeHash })))]
        : []),
    ];
    // batch = transaction : jamais un état sans codes ni doublons.
    await this.db.batch(queries as [
      (typeof queries)[number], ...(typeof queries)[number][],
    ]);
  }
  async listRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]> {
    const rows = await this.db.select().from(schema.recoveryCodes)
      .where(eq(schema.recoveryCodes.userId, userId));
    return rows.map((r) => ({
      id: r.id, userId: r.userId, codeHash: r.codeHash,
      usedAt: isoOrNull(r.usedAt), createdAt: iso(r.createdAt),
    }));
  }
  async consumeRecoveryCode(userId: string, codeHash: string) {
    const rows = await this.db.update(schema.recoveryCodes)
      .set({ usedAt: new Date() }).where(and(
        eq(schema.recoveryCodes.userId, userId),
        eq(schema.recoveryCodes.codeHash, codeHash),
        isNull(schema.recoveryCodes.usedAt))).returning();
    return rows.length > 0;
  }

  async getCentreData(centreId: string): Promise<CentreData> {
    const [teachers, groups, students, slots, attendance, payments, leads] =
      await Promise.all([
        this.db.select().from(schema.teachers).where(eq(schema.teachers.centreId, centreId)),
        this.db.select().from(schema.groups).where(eq(schema.groups.centreId, centreId)),
        this.db.select().from(schema.students).where(and(
          eq(schema.students.centreId, centreId),
          isNull(schema.students.archivedAt))),
        this.db.select().from(schema.slots).where(eq(schema.slots.centreId, centreId)),
        this.db.select().from(schema.attendance).where(eq(schema.attendance.centreId, centreId)),
        this.db.select().from(schema.payments).where(and(
          eq(schema.payments.centreId, centreId),
          isNull(schema.payments.deletedAt))),
        this.db.select().from(schema.leads).where(eq(schema.leads.centreId, centreId)),
      ]);
    return {
      teachers: teachers.map(mapTeacher),
      groups: groups.map(mapGroup),
      students: students.map(mapStudent),
      slots,
      attendance: attendance.map(mapAttendance),
      payments: payments.map(mapPayment),
      leads: leads.map(mapLead),
    };
  }

  async createTeacher(centreId: string, input: TeacherInput) {
    const [row] = await this.db.insert(schema.teachers)
      .values({ ...input, centreId }).returning();
    return mapTeacher(row);
  }
  async deleteTeacher(centreId: string, id: string) {
    const rows = await this.db.delete(schema.teachers).where(and(
      eq(schema.teachers.id, id), eq(schema.teachers.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createGroup(centreId: string, input: GroupInput) {
    const [row] = await this.db.insert(schema.groups).values({
      ...input, centreId,
      monthlyFee: input.monthlyFee == null ? null : String(input.monthlyFee),
    }).returning();
    return mapGroup(row);
  }
  async deleteGroup(centreId: string, id: string) {
    const rows = await this.db.delete(schema.groups).where(and(
      eq(schema.groups.id, id), eq(schema.groups.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async createStudent(centreId: string, input: StudentInput) {
    const [row] = await this.db.insert(schema.students).values({
      parentName: "", parentPhone: "", parentEmail: "", birthdate: null,
      ...input, centreId,
      archivedAt: input.archivedAt ? new Date(input.archivedAt) : null,
    }).returning();
    return mapStudent(row);
  }
  async archiveStudent(centreId: string, id: string) {
    const now = new Date();
    const rows = await this.db.update(schema.students)
      .set({ archivedAt: now, updatedAt: now }).where(and(
        eq(schema.students.id, id),
        eq(schema.students.centreId, centreId),
        isNull(schema.students.archivedAt))).returning();
    return rows.length > 0;
  }
  async deleteStudent(centreId: string, id: string) {
    return this.archiveStudent(centreId, id);
  }

  async createSlot(centreId: string, input: SlotInput) {
    const [row] = await this.db.insert(schema.slots)
      .values({ ...input, centreId }).returning();
    return row;
  }
  async deleteSlot(centreId: string, id: string) {
    const rows = await this.db.delete(schema.slots).where(and(
      eq(schema.slots.id, id), eq(schema.slots.centreId, centreId))).returning();
    return rows.length > 0;
  }

  async setAttendance(centreId: string, entries: AttendanceEntry[]) {
    if (entries.length === 0) return;
    // Isolation : ne garder que les étudiants et séances du centre.
    const [centreStudents, centreSlots] = await Promise.all([
      this.db.select({ id: schema.students.id }).from(schema.students)
        .where(eq(schema.students.centreId, centreId)),
      this.db.select({ id: schema.slots.id }).from(schema.slots)
        .where(eq(schema.slots.centreId, centreId)),
    ]);
    const validStudents = new Set(centreStudents.map((s) => s.id));
    const validSlots = new Set(centreSlots.map((s) => s.id));
    const rows = entries
      .filter((e) => validStudents.has(e.studentId) &&
        (e.slotId == null || validSlots.has(e.slotId)))
      .map((e) => ({
        centreId, studentId: e.studentId, sessionDate: e.sessionDate,
        present: e.present, slotId: e.slotId ?? null,
        slotKey: e.slotId ?? "",
      }));
    if (rows.length === 0) return;
    await this.db.insert(schema.attendance).values(rows).onConflictDoUpdate({
      target: [
        schema.attendance.studentId, schema.attendance.sessionDate,
        schema.attendance.slotKey,
      ],
      set: { present: sql`excluded.present`, slotId: sql`excluded.slot_id` },
    });
  }

  async createPayment(centreId: string, input: PaymentInput) {
    if (!(input.amount > 0)) throw new Error("Montant invalide : doit être > 0.");
    const amountPaid = input.amountPaid ?? (input.paidOn ? input.amount : 0);
    try {
      const [row] = await this.db.insert(schema.payments).values({
        ...input, centreId,
        amount: String(input.amount), amountPaid: String(amountPaid),
        monthKey: input.monthKey ?? null,
        deletedAt: input.deletedAt ? new Date(input.deletedAt) : null,
      }).returning();
      return mapPayment(row);
    } catch (err) { rethrowUnique(err); }
  }
  async markPaymentPaid(centreId: string, id: string, paidOn: string) {
    const rows = await this.db.update(schema.payments).set({
      amountPaid: sql`${schema.payments.amount}`,
      paidOn: sql`coalesce(${schema.payments.paidOn}, ${paidOn}::date)`,
      updatedAt: new Date(),
    }).where(and(
      eq(schema.payments.id, id),
      eq(schema.payments.centreId, centreId),
      isNull(schema.payments.deletedAt),
      sql`${schema.payments.amountPaid} < ${schema.payments.amount}`,
    )).returning();
    return rows.length > 0;
  }
  async recordPartialPayment(
    centreId: string, id: string, amount: number, paidOn: string,
  ) {
    if (!(amount > 0)) return null;
    const rows = await this.db.update(schema.payments).set({
      amountPaid: sql`least(${schema.payments.amount}, ${schema.payments.amountPaid} + ${String(amount)}::numeric)`,
      paidOn: sql`case when ${schema.payments.amountPaid} + ${String(amount)}::numeric >= ${schema.payments.amount} then coalesce(${schema.payments.paidOn}, ${paidOn}::date) else ${schema.payments.paidOn} end`,
      updatedAt: new Date(),
    }).where(and(
      eq(schema.payments.id, id),
      eq(schema.payments.centreId, centreId),
      isNull(schema.payments.deletedAt),
      sql`${schema.payments.amountPaid} < ${schema.payments.amount}`,
    )).returning();
    return rows.length > 0 ? mapPayment(rows[0]) : null;
  }
  async deletePayment(centreId: string, id: string) {
    const now = new Date();
    const rows = await this.db.update(schema.payments)
      .set({ deletedAt: now, updatedAt: now }).where(and(
        eq(schema.payments.id, id),
        eq(schema.payments.centreId, centreId),
        isNull(schema.payments.deletedAt))).returning();
    return rows.length > 0;
  }

  async createLead(centreId: string, input: LeadInput) {
    try {
      const [row] = await this.db.insert(schema.leads)
        .values({ ...input, centreId }).returning();
      return mapLead(row);
    } catch (err) {
      rethrowUnique(err, input.kind === "reservation");
    }
  }
  async setLeadStatus(centreId: string, id: string, status: LeadStatus) {
    const rows = await this.db.update(schema.leads)
      .set({ status, updatedAt: new Date() }).where(and(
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
    const birth = lead.detail.birthDate ?? lead.detail.birthdate;
    // Réclamer le lead d'abord (conditionnel) : une double conversion
    // concurrente échoue ici au lieu de créer deux élèves.
    const studentId = newId();
    const claimed = await this.db.update(schema.leads).set({
      status: "converti", convertedStudentId: studentId,
      updatedAt: new Date(),
    }).where(and(
      eq(schema.leads.id, leadId),
      eq(schema.leads.centreId, centreId),
      sql`${schema.leads.status} <> 'converti'`,
    )).returning();
    if (claimed.length === 0) return null;
    try {
      const [row] = await this.db.insert(schema.students).values({
        id: studentId, centreId, name: lead.studentName, groupId,
        phone: lead.phone, enrolledOn: todayIso(),
        source: lead.kind, // test | reservation | inscription
        parentName: lead.parentName,
        parentPhone: lead.parentName ? lead.phone : "",
        parentEmail: lead.email,
        birthdate: typeof birth === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(birth) ? birth : null,
      }).returning();
      return mapStudent(row);
    } catch (err) {
      // Rollback manuel du claim si la création de l'élève échoue.
      await this.db.update(schema.leads).set({
        status: lead.status, convertedStudentId: null,
        updatedAt: new Date(),
      }).where(and(
        eq(schema.leads.id, leadId), eq(schema.leads.centreId, centreId)));
      throw err;
    }
  }
}
