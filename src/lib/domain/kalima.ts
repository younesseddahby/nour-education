/**
 * Moteur Kalima (phase 1) porté en TypeScript : remplissage, assiduité,
 * paiements (partiels inclus), alertes filtrées par rôle, conflits
 * d'emploi du temps, recherche, exports CSV, liens WhatsApp.
 * Mêmes seuils que le moteur Python vérifié en phase 1 (31 tests) :
 * presque plein ≥ 85 %, remplissage faible < 40 %, absences répétées ≥ 3,
 * échéance proche ≤ 7 jours.
 *
 * Argent : tous les calculs passent par des centimes entiers
 * (toCentimes/fromCentimes) — jamais d'addition de flottants.
 */
import type {
  CentreData, Group, Lead, Payment, Role, Student,
} from "./types";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export const ALMOST_FULL_THRESHOLD = 0.85;
export const LOW_FILL_THRESHOLD = 0.4;
export const REPEATED_ABSENCE_THRESHOLD = 3;
export const DUE_SOON_DAYS = 7;
export const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// ---------------------------------------------------------------- argent

/** Montant (dirhams, 2 décimales max) → centimes entiers, sans dérive. */
export function toCentimes(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  // Arrondi au centime le plus proche via la représentation décimale,
  // pour que 0.1 + 0.2 et 19.99 ne dérivent jamais.
  return Math.round(Number(amount.toFixed(2)) * 100);
}

export function fromCentimes(centimes: number): number {
  return Math.round(centimes) / 100;
}

/** Total versé, borné à [0, amount] (données héritées incluses). */
export function amountPaidOf(p: Payment): number {
  const paid = Math.min(
    Math.max(toCentimes(p.amountPaid ?? (p.paidOn ? p.amount : 0)), 0),
    Math.max(toCentimes(p.amount), 0),
  );
  return fromCentimes(paid);
}

/** Reste à payer d'un paiement (0 si soldé). */
export function paymentBalance(p: Payment): number {
  return fromCentimes(
    Math.max(toCentimes(p.amount) - toCentimes(amountPaidOf(p)), 0),
  );
}

export function isFullyPaid(p: Payment): boolean {
  return toCentimes(p.amount) > 0 && paymentBalance(p) === 0;
}

/** Solde total restant d'un élève (paiements non supprimés). */
export function studentBalance(data: CentreData, studentId: string): number {
  let centimes = 0;
  for (const p of data.payments) {
    if (p.studentId === studentId && !p.deletedAt) {
      centimes += toCentimes(paymentBalance(p));
    }
  }
  return fromCentimes(centimes);
}

export type PaymentStatus = "payé" | "partiel" | "en attente" | "en retard";

export function paymentStatus(p: Payment, today: string): PaymentStatus {
  if (isFullyPaid(p) || (p.paidOn && paymentBalance(p) === 0)) return "payé";
  if (amountPaidOf(p) > 0) return "partiel";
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
  /** Total encaissé (somme des amountPaid bornés). */
  paid: number;
  /** Reste à payer, échéance non dépassée. */
  pending: number;
  /** Reste à payer, échéance dépassée. */
  overdue: number;
  nbPaid: number;
  nbPartial: number;
  nbPending: number;
  nbOverdue: number;
  recoveryRate: number | null;
}

export function paymentSummary(data: CentreData, today: string): PaymentSummary {
  let paidC = 0, pendingC = 0, overdueC = 0;
  let nbPaid = 0, nbPartial = 0, nbPending = 0, nbOverdue = 0;
  for (const p of data.payments) {
    if (p.deletedAt) continue;
    paidC += toCentimes(amountPaidOf(p));
    const balanceC = toCentimes(paymentBalance(p));
    if (balanceC === 0) { nbPaid++; continue; }
    if (amountPaidOf(p) > 0) nbPartial++;
    if (p.dueDate < today) { overdueC += balanceC; nbOverdue++; }
    else { pendingC += balanceC; nbPending++; }
  }
  const totalC = paidC + pendingC + overdueC;
  return {
    paid: fromCentimes(paidC),
    pending: fromCentimes(pendingC),
    overdue: fromCentimes(overdueC),
    nbPaid, nbPartial, nbPending, nbOverdue,
    recoveryRate: totalC > 0 ? paidC / totalC : null,
  };
}

// ---------------------------------------------------------------- alertes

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

/** Alertes complètes (vue admin). Pour l'UI, préférer alertsForRole. */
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
    if (p.deletedAt) continue;
    const balance = paymentBalance(p);
    if (balance === 0) continue;
    const student = data.students.find((s) => s.id === p.studentId);
    if (!student) continue;
    if (p.dueDate < today) {
      const late = Math.round(
        (Date.parse(today) - Date.parse(p.dueDate)) / 86_400_000,
      );
      result.push({ kind: "paiement_en_retard", severity: "urgent", refId: p.id,
        message: `Paiement de ${student.name} en retard de ${late} jour(s) (échéance ${p.dueDate}, reste ${balance} MAD).` });
    } else if (p.dueDate <= soon) {
      result.push({ kind: "échéance_proche", severity: "info", refId: p.id,
        message: `Échéance proche pour ${student.name} : ${p.dueDate} (reste ${balance} MAD).` });
    }
  }
  result.push(...scheduleConflicts(data));
  const order = { urgent: 0, attention: 1, info: 2 } as const;
  return result.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Kinds d'alertes réservés à l'admin (argent + demandes). */
export const ADMIN_ONLY_ALERT_KINDS = new Set([
  "paiement_en_retard", "échéance_proche",
]);

/**
 * Alertes visibles par un rôle : un enseignant ne voit jamais les
 * paiements ; un élève ne voit aucune alerte du centre.
 */
export function alertsForRole(
  data: CentreData, today: string, role: Role,
): Alert[] {
  if (role === "eleve") return [];
  const all = alerts(data, today);
  if (role === "admin") return all;
  return all.filter((a) => !ADMIN_ONLY_ALERT_KINDS.has(a.kind));
}

/**
 * Données du centre filtrées par rôle, à utiliser côté serveur avant
 * tout rendu : enseignant = ni paiements ni demandes ; élève = rien
 * (l'espace élève passe par getStudentSpace).
 */
export function centreDataForRole(data: CentreData, role: Role): CentreData {
  if (role === "admin") return data;
  if (role === "enseignant") return { ...data, payments: [], leads: [] };
  return {
    teachers: [], groups: [], students: [], slots: [],
    attendance: [], payments: [], leads: [],
  };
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

/** Dashboard filtré par rôle (paiements/demandes masqués hors admin). */
export function dashboardForRole(
  data: CentreData, today: string, role: Role,
): Dashboard {
  const scoped = centreDataForRole(data, role);
  const dash = dashboard(scoped, today);
  dash.nbAlerts = alertsForRole(data, today, role).length;
  return dash;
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

// ---------------------------------------------------------------- exports

const csvEsc = (v: string) =>
  (/[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const toCsv = (rows: string[][]) =>
  rows.map((r) => r.map(csvEsc).join(";")).join("\n") + "\n";
const money = (n: number) => fromCentimes(toCentimes(n)).toFixed(2);

export function studentsCsv(data: CentreData, today: string): string {
  const latest = new Map<string, Payment>();
  for (const p of data.payments) {
    if (p.deletedAt) continue;
    const cur = latest.get(p.studentId);
    if (!cur || p.dueDate > cur.dueDate) latest.set(p.studentId, p);
  }
  const rows = [["id", "nom", "groupe", "langue", "niveau", "inscrit_le",
    "telephone", "parent", "telephone_parent", "email_parent",
    "date_naissance", "absences", "statut_paiement", "solde_restant"]];
  for (const s of [...data.students].sort((a, b) => fold(a.name).localeCompare(fold(b.name)))) {
    const g = data.groups.find((x) => x.id === s.groupId);
    const p = latest.get(s.id);
    rows.push([s.id, s.name, g?.name ?? "", g?.language ?? "", g?.level ?? "",
      s.enrolledOn, s.phone, s.parentName, s.parentPhone, s.parentEmail,
      s.birthdate ?? "", String(studentAbsences(data, s.id)),
      p ? paymentStatus(p, today) : "aucun paiement suivi",
      money(studentBalance(data, s.id))]);
  }
  return toCsv(rows);
}

export function paymentsCsv(
  data: CentreData,
  today: string = new Date().toISOString().slice(0, 10),
): string {
  const rows = [["id", "eleve", "groupe", "libelle", "montant", "verse",
    "reste", "echeance", "paye_le", "statut", "mois"]];
  const sorted = [...data.payments]
    .filter((p) => !p.deletedAt)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  for (const p of sorted) {
    const s = data.students.find((x) => x.id === p.studentId);
    const g = data.groups.find((x) => x.id === s?.groupId);
    rows.push([p.id, s?.name ?? "", g?.name ?? "", p.label,
      money(p.amount), money(amountPaidOf(p)), money(paymentBalance(p)),
      p.dueDate, p.paidOn ?? "", paymentStatus(p, today), p.monthKey ?? ""]);
  }
  return toCsv(rows);
}

export function attendanceCsv(data: CentreData): string {
  const rows = [["date", "eleve", "groupe", "seance", "present"]];
  const slotLabel = (slotId: string | null) => {
    if (!slotId) return "";
    const slot = data.slots.find((s) => s.id === slotId);
    return slot ? `${WEEKDAYS[slot.weekday]} ${slot.start}-${slot.end}` : slotId;
  };
  const sorted = [...data.attendance].sort(
    (a, b) => a.sessionDate.localeCompare(b.sessionDate));
  for (const a of sorted) {
    const s = data.students.find((x) => x.id === a.studentId);
    const g = data.groups.find((x) => x.id === s?.groupId);
    rows.push([a.sessionDate, s?.name ?? "", g?.name ?? "",
      slotLabel(a.slotId), a.present ? "oui" : "non"]);
  }
  return toCsv(rows);
}

// ---------------------------------------------------------------- messages

export function reminderMessage(
  data: CentreData, payment: Payment, centreName: string,
): string {
  const student = data.students.find((s) => s.id === payment.studentId);
  const group = data.groups.find((g) => g.id === student?.groupId);
  const due = payment.dueDate.split("-").reverse().join("/");
  const balance = paymentBalance(payment);
  const balanceText = balance > 0 && amountPaidOf(payment) > 0
    ? ` Il reste ${balance} MAD à régler sur cette échéance.`
    : "";
  return [
    `Bonjour ${student?.parentName || student?.name || ""},`, "",
    `Nous espérons que les cours${group ? ` de ${group.language} (${group.level})` : ""} se passent bien. Petit rappel amical : l'échéance de paiement arrive le ${due}.${balanceText} Si vous avez déjà réglé, ignorez ce message.`, "",
    "Merci et à très bientôt,", centreName,
  ].join("\n");
}

/** Message d'absence (parent ou élève). student = id ou objet Student. */
export function absenceMessage(
  data: CentreData, student: Student | string, centreName: string,
  sessionDate?: string,
): string {
  const s = typeof student === "string"
    ? data.students.find((x) => x.id === student)
    : student;
  const group = data.groups.find((g) => g.id === s?.groupId);
  const when = sessionDate
    ? ` le ${sessionDate.split("-").reverse().join("/")}`
    : "";
  const abs = s ? studentAbsences(data, s.id) : 0;
  return [
    `Bonjour ${s?.parentName || s?.name || ""},`, "",
    `Nous vous informons que ${s?.name ?? "votre enfant"} était absent(e)${when}${group ? ` au cours de ${group.language} (${group.level})` : ""}.` +
      (abs >= REPEATED_ABSENCE_THRESHOLD
        ? ` C'est sa ${abs}e absence : merci de nous contacter pour en discuter.`
        : " Merci de nous prévenir en cas d'empêchement."), "",
    "Cordialement,", centreName,
  ].join("\n");
}

/** Message de relance d'une demande (lead) reçue via la vitrine. */
export function leadFollowUpMessage(lead: Lead, centreName: string): string {
  const who = lead.parentName || lead.studentName;
  const detail = lead.kind === "reservation"
    ? `votre réservation de séance d'essai${lead.detail.day ? ` (${String(lead.detail.day)}${lead.detail.time ? ` à ${String(lead.detail.time).replace(":", "h")}` : ""})` : ""}`
    : lead.kind === "test"
      ? "votre test de niveau"
      : "votre demande d'inscription";
  return [
    `Bonjour ${who},`, "",
    `Merci pour ${detail} chez ${centreName} (référence ${lead.reference}). Nous revenons vers vous pour la suite : avez-vous un moment pour en discuter ?`, "",
    "À très bientôt,", centreName,
  ].join("\n");
}

/**
 * Lien WhatsApp (wa.me) vers un numéro marocain ou international.
 * Retourne "" si le numéro est inexploitable (< 9 chiffres).
 */
export function whatsappLink(phone: string, message: string): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("0")) {
    digits = "212" + digits.slice(1); // numéro marocain national
  }
  if (digits.length < 9 || digits.length > 15) return "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// ---------------------------------------------------------------- reçu

export interface PaymentReceipt {
  centreName: string;
  payment: Payment;
  student: Student | null;
  group: Group | null;
  amount: number;
  amountPaid: number;
  balance: number;
  status: PaymentStatus;
  issuedOn: string; // YYYY-MM-DD
}

/** Données d'un reçu de paiement, prêtes à afficher/imprimer côté UI. */
export function getPaymentReceipt(
  data: CentreData, paymentId: string, centreName: string,
  today: string = new Date().toISOString().slice(0, 10),
): PaymentReceipt | null {
  const payment = data.payments.find((p) => p.id === paymentId && !p.deletedAt);
  if (!payment) return null;
  const student = data.students.find((s) => s.id === payment.studentId) ?? null;
  const group = data.groups.find((g) => g.id === student?.groupId) ?? null;
  return {
    centreName, payment, student, group,
    amount: fromCentimes(toCentimes(payment.amount)),
    amountPaid: amountPaidOf(payment),
    balance: paymentBalance(payment),
    status: paymentStatus(payment, today),
    issuedOn: today,
  };
}
