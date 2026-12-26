/**
 * Moteur Kalima (phase 1) porté en TypeScript : remplissage, assiduité,
 * paiements, alertes, conflits d'emploi du temps, recherche, export CSV.
 * Mêmes seuils que le moteur Python vérifié en phase 1 (31 tests) :
 * presque plein ≥ 85 %, remplissage faible < 40 %, absences répétées ≥ 3,
 * échéance proche ≤ 7 jours.
 */
import type { CentreData, Group, Payment, Student } from "./types";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export const ALMOST_FULL_THRESHOLD = 0.85;
export const LOW_FILL_THRESHOLD = 0.4;
export const REPEATED_ABSENCE_THRESHOLD = 3;
export const DUE_SOON_DAYS = 7;
export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export type PaymentStatus = "payé" | "en attente" | "en retard";

export function paymentStatus(p: Payment, today: string): PaymentStatus {
  if (p.paidOn) return "payé";
  return p.dueDate < today ? "en retard" : "en attente";
}

export function studentsOf(data: CentreData, groupId: string): Student[] {
  return data.students.filter((s) => s.groupId === groupId);
}

export function fillRate(data: CentreData, group: Group): number {
  return group.capacity > 0 ? studentsOf(data, group.id).length / group.capacity : 0;
}

export function attendanceRate(records: { present: boolean }[]): number | null {
  if (records.length === 0) return null; // on n'invente pas de chiffre
  return records.filter((r) => r.present).length / records.length;
}

export function studentAbsences(data: CentreData, studentId: string): number {
  return data.attendance.filter((a) => a.studentId === studentId && !a.present).length;
}

export interface PaymentSummary {
  paid: number;
  pending: number;
  overdue: number;
  nbPaid: number;
  nbPending: number;
  nbOverdue: number;
  recoveryRate: number | null;
}

export function paymentSummary(data: CentreData, today: string): PaymentSummary {
  const s: PaymentSummary = {
    paid: 0, pending: 0, overdue: 0, nbPaid: 0, nbPending: 0, nbOverdue: 0,
    recoveryRate: null,
  };
  for (const p of data.payments) {
    const st = paymentStatus(p, today);
    if (st === "payé") { s.paid += p.amount; s.nbPaid++; }
    else if (st === "en retard") { s.overdue += p.amount; s.nbOverdue++; }
    else { s.pending += p.amount; s.nbPending++; }
  }
  const total = s.paid + s.pending + s.overdue;
  s.recoveryRate = total > 0 ? s.paid / total : null;
  return s;
}

export interface Alert {
  kind: string;
  severity: "info" | "attention" | "urgent";
  message: string;
  refId: string;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function scheduleConflicts(data: CentreData): Alert[] {
  const found: Alert[] = [];
  const groups = new Map(data.groups.map((g) => [g.id, g]));
  const slots = [...data.slots].sort(
    (a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start),
  );
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i], b = slots[j];
      if (a.weekday !== b.weekday || a.groupId === b.groupId) continue;
      const overlap = toMinutes(a.start) < toMinutes(b.end) &&
        toMinutes(b.start) < toMinutes(a.end);
      if (!overlap) continue;
      const ga = groups.get(a.groupId), gb = groups.get(b.groupId);
      if (!ga || !gb) continue;
      if (ga.teacherId && ga.teacherId === gb.teacherId) {
        found.push({
          kind: "conflit_emploi_du_temps", severity: "urgent", refId: ga.id,
          message: `Conflit enseignant : ${ga.name} et ${gb.name} se chevauchent le ${WEEKDAYS[a.weekday].toLowerCase()} (${a.start}–${a.end} / ${b.start}–${b.end}).`,
        });
      }
      if (ga.room && ga.room === gb.room) {
        found.push({
          kind: "conflit_emploi_du_temps", severity: "urgent", refId: ga.id,
          message: `Conflit de salle (${ga.room}) : ${ga.name} et ${gb.name} se chevauchent le ${WEEKDAYS[a.weekday].toLowerCase()}.`,
        });
      }
    }
  }
  return found;
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function alerts(data: CentreData, today: string): Alert[] {
  const result: Alert[] = [];
  for (const group of data.groups) {
    const enrolled = studentsOf(data, group.id).length;
    const rate = fillRate(data, group);
    if (enrolled >= group.capacity) {
      result.push({ kind: "groupe_complet", severity: "attention", refId: group.id,
        message: `${group.name} est complet (${enrolled}/${group.capacity}).` });
    } else if (rate >= ALMOST_FULL_THRESHOLD) {
      result.push({ kind: "groupe_presque_plein", severity: "attention", refId: group.id,
        message: `${group.name} est presque plein : ${enrolled}/${group.capacity} places (${Math.round(rate * 100)} %).` });
    } else if (rate < LOW_FILL_THRESHOLD) {
      result.push({ kind: "remplissage_faible", severity: "info", refId: group.id,
        message: `${group.name} se remplit lentement : ${enrolled}/${group.capacity} places (${Math.round(rate * 100)} %).` });
    }
  }
  const groupName = (id: string | null) =>
    data.groups.find((g) => g.id === id)?.name ?? "sans groupe";
  for (const student of data.students) {
    const abs = studentAbsences(data, student.id);
    if (abs >= REPEATED_ABSENCE_THRESHOLD) {
      result.push({ kind: "absences_répétées", severity: "attention", refId: student.id,
        message: `${student.name} cumule ${abs} absences (${groupName(student.groupId)}).` });
    }
  }
  const soon = addDays(today, DUE_SOON_DAYS);
  for (const p of data.payments) {
    const student = data.students.find((s) => s.id === p.studentId);
    if (!student) continue;
    const st = paymentStatus(p, today);
    if (st === "en retard") {
      const late = Math.round(
        (Date.parse(today) - Date.parse(p.dueDate)) / 86_400_000,
      );
      result.push({ kind: "paiement_en_retard", severity: "urgent", refId: p.id,
        message: `Paiement de ${student.name} en retard de ${late} jour(s) (échéance ${p.dueDate}).` });
    } else if (st === "en attente" && p.dueDate <= soon) {
      result.push({ kind: "échéance_proche", severity: "info", refId: p.id,
        message: `Échéance proche pour ${student.name} : ${p.dueDate}.` });
    }
  }
  result.push(...scheduleConflicts(data));
  const order = { urgent: 0, attention: 1, info: 2 } as const;
  return result.sort((a, b) => order[a.severity] - order[b.severity]);
}

export interface Dashboard {
  nbStudents: number;
  nbTeachers: number;
  nbGroups: number;
  totalPlaces: number;
  globalFillRate: number | null;
  attendanceRate: number | null;
  payments: PaymentSummary;
  nbAlerts: number;
  nbNewLeads: number;
}

export function dashboard(data: CentreData, today: string): Dashboard {
  const places = data.groups.reduce((n, g) => n + g.capacity, 0);
  return {
    nbStudents: data.students.length,
    nbTeachers: data.teachers.length,
    nbGroups: data.groups.length,
    totalPlaces: places,
    globalFillRate: places > 0 ? data.students.length / places : null,
    attendanceRate: attendanceRate(data.attendance),
    payments: paymentSummary(data, today),
    nbAlerts: alerts(data, today).length,
    nbNewLeads: data.leads.filter((l) => l.status === "nouveau").length,
  };
}

export function canEnrol(data: CentreData, groupId: string): { ok: boolean; message: string } {
  const group = data.groups.find((g) => g.id === groupId);
  if (!group) return { ok: false, message: "Groupe introuvable." };
  if (studentsOf(data, groupId).length >= group.capacity) {
    return { ok: false, message: `${group.name} est complet (${group.capacity} places).` };
  }
  return { ok: true, message: "Place disponible." };
}

export function fold(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

export function searchStudents(
  data: CentreData, query = "", groupId?: string, level?: string,
): Student[] {
  const needle = fold(query.trim());
  return data.students
    .filter((s) => {
      const group = data.groups.find((g) => g.id === s.groupId);
      if (groupId && s.groupId !== groupId) return false;
      if (level && group?.level !== level) return false;
      if (!needle) return true;
      return fold(`${s.name} ${group?.name ?? ""} ${group?.language ?? ""}`).includes(needle);
    })
    .sort((a, b) => fold(a.name).localeCompare(fold(b.name)));
}

export function studentsCsv(data: CentreData, today: string): string {
  const latest = new Map<string, Payment>();
  for (const p of data.payments) {
    const cur = latest.get(p.studentId);
    if (!cur || p.dueDate > cur.dueDate) latest.set(p.studentId, p);
  }
  const esc = (v: string) => (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = [["id", "nom", "groupe", "langue", "niveau", "inscrit_le", "absences", "statut_paiement"]];
  for (const s of [...data.students].sort((a, b) => fold(a.name).localeCompare(fold(b.name)))) {
    const g = data.groups.find((x) => x.id === s.groupId);
    const p = latest.get(s.id);
    rows.push([s.id, s.name, g?.name ?? "", g?.language ?? "", g?.level ?? "",
      s.enrolledOn, String(studentAbsences(data, s.id)),
      p ? paymentStatus(p, today) : "aucun paiement suivi"]);
  }
  return rows.map((r) => r.map(esc).join(";")).join("\n") + "\n";
}

export function reminderMessage(
  data: CentreData, payment: Payment, centreName: string,
): string {
  const student = data.students.find((s) => s.id === payment.studentId);
  const group = data.groups.find((g) => g.id === student?.groupId);
  const due = payment.dueDate.split("-").reverse().join("/");
  return [
    `Bonjour ${student?.name ?? ""},`, "",
    `Nous espérons que vos cours${group ? ` de ${group.language} (${group.level})` : ""} se passent bien. Petit rappel amical : l'échéance de votre paiement suivi arrive le ${due}. Si vous avez déjà réglé, ignorez ce message.`, "",
    "Merci et à très bientôt,", centreName,
  ].join("\n");
}
