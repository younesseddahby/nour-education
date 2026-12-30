/**
 * Schéma PostgreSQL (Drizzle). Chaque table métier porte centre_id :
 * l'isolation multi-centre est structurelle, et chaque requête du
 * repository filtre dessus. Voir aussi db/schema.sql (lisible).
 */
import { sql } from "drizzle-orm";
import {
  boolean, date, index, integer, jsonb, numeric, pgTable, text,
  timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const centres = pgTable("centres", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  city: text("city").notNull().default(""),
  description: text("description").notNull().default(""),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  role: text("role").notNull().default("admin"), // admin | enseignant | eleve
  studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("users_centre_idx").on(t.centreId),
  uniqueIndex("users_student_id_unique").on(t.studentId),
]);

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 du jeton de session
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

/**
 * Codes de récupération (admin/enseignant) : affichés une seule fois à
 * la génération, seul le sha256 du code normalisé est stocké.
 */
export const recoveryCodes = pgTable("recovery_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [
  index("recovery_codes_user_idx").on(t.userId),
  uniqueIndex("recovery_codes_hash_uq").on(t.codeHash),
]);

export const teachers = pgTable("teachers", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  languages: jsonb("languages").$type<string[]>().notNull().default([]),
  email: text("email").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("teachers_centre_idx").on(t.centreId)]);

export const groups = pgTable("groups", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  language: text("language").notNull(),
  level: text("level").notNull(), // A1..C1
  teacherId: uuid("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
  room: text("room").notNull().default(""),
  capacity: integer("capacity").notNull(),
  monthlyFee: numeric("monthly_fee", { precision: 12, scale: 2 }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("groups_centre_idx").on(t.centreId)]);

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  groupId: uuid("group_id").references(() => groups.id, { onDelete: "set null" }),
  phone: text("phone").notNull().default(""),
  enrolledOn: date("enrolled_on").notNull(),
  source: text("source").notNull().default("manuel"), // manuel|test|reservation|inscription|demo
  parentName: text("parent_name").notNull().default(""),
  parentPhone: text("parent_phone").notNull().default(""),
  parentEmail: text("parent_email").notNull().default(""),
  birthdate: date("birthdate"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("students_centre_idx").on(t.centreId), index("students_group_idx").on(t.groupId)]);

export const slots = pgTable("slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  groupId: uuid("group_id").notNull().references(() => groups.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(), // 0 = lundi
  start: text("start").notNull(), // HH:MM
  end: text("end").notNull(),
}, (t) => [index("slots_centre_idx").on(t.centreId)]);

export const attendance = pgTable("attendance", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  sessionDate: date("session_date").notNull(),
  present: boolean("present").notNull(),
  slotId: uuid("slot_id").references(() => slots.id, { onDelete: "set null" }),
  // Clé d'unicité : slot_id ou '' (les NULL ne sont pas uniques en SQL).
  slotKey: text("slot_key").notNull().default(""),
}, (t) => [
  index("attendance_centre_idx").on(t.centreId),
  uniqueIndex("attendance_student_date_slot_uq")
    .on(t.studentId, t.sessionDate, t.slotKey),
]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(), // saisi par l'utilisateur
  amountPaid: numeric("amount_paid", { precision: 12, scale: 2 }).notNull().default("0"),
  label: text("label").notNull().default(""),
  dueDate: date("due_date").notNull(),
  paidOn: date("paid_on"),
  monthKey: text("month_key"), // YYYY-MM si mensualité générée
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("payments_centre_idx").on(t.centreId),
  // Une seule mensualité générée par élève et par mois (idempotence,
  // y compris si l'admin l'a ensuite supprimée en soft-delete).
  uniqueIndex("payments_student_month_uq")
    .on(t.centreId, t.studentId, t.monthKey)
    .where(sql`${t.monthKey} is not null`),
]);

export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().defaultRandom(),
  centreId: uuid("centre_id").notNull().references(() => centres.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // test | reservation | inscription
  status: text("status").notNull().default("nouveau"), // nouveau|contacte|converti|archive
  studentName: text("student_name").notNull(),
  parentName: text("parent_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
  reference: text("reference").notNull(),
  convertedStudentId: uuid("converted_student_id").references(() => students.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("leads_centre_idx").on(t.centreId),
  // Anti double-réservation : un seul créneau d'essai actif par centre,
  // date et heure (les réservations archivées libèrent le créneau).
  uniqueIndex("leads_booking_slot_uq")
    .on(t.centreId, sql`(${t.detail}->>'dayDate')`, sql`(${t.detail}->>'time')`)
    .where(sql`${t.kind} = 'reservation' and ${t.status} <> 'archive' and ${t.detail}->>'dayDate' is not null`),
]);
