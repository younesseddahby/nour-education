"use server";

/**
 * Mutations du back-office. Chaque action revérifie la session, le rôle
 * et le centre côté serveur — les identifiants venant du formulaire ne
 * sont jamais crus sans le filtre centreId du repository.
 *
 * Rôles : paiements, demandes, équipe, groupes, élèves, enseignants et
 * emploi du temps = admin uniquement. Présence = admin + enseignant.
 * Mot de passe / codes de récupération = le compte connecté lui-même.
 */
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createSession, hashPassword, SESSION_COOKIE, sessionCookieOptions,
} from "@/lib/auth";
import { getRepo } from "@/lib/db";
import { isValidIsoDate, todayIso } from "@/lib/db/repository";
import { canEnrol, LEVELS } from "@/lib/domain/kalima";
import type { LeadStatus } from "@/lib/domain/types";
import { changePassword, generateRecoveryCodes } from "@/lib/recovery";
import {
  generateMonthlyFees as generateMonthlyFeesService, recordAttendance,
} from "@/lib/services";
import { requireAdmin, requireUser } from "@/lib/session";
import {
  createStudentAccount, resetStudentPassword,
} from "@/lib/student-account";

/** État retourné aux formulaires admin (mot de passe affiché une fois). */
export interface AdminFormState {
  ok?: boolean;
  error?: string;
  email?: string;
  temporaryPassword?: string;
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function addStudent(
  _prev: AdminFormState, fd: FormData,
): Promise<AdminFormState> {
  const { centre } = await requireAdmin();
  const repo = getRepo();
  const name = str(fd, "name");
  const groupId = str(fd, "groupId") || null;
  if (name.length < 2) return { error: "Nom trop court." };
  const birthdate = str(fd, "birthdate");
  if (birthdate && !isValidIsoDate(birthdate)) {
    return { error: "Date de naissance invalide." };
  }
  if (groupId) {
    const data = await repo.getCentreData(centre.id);
    if (!canEnrol(data, groupId).ok) {
      return { error: "Groupe complet : choisissez un autre groupe." };
    }
  }
  const student = await repo.createStudent(centre.id, {
    name, groupId, phone: str(fd, "phone"),
    enrolledOn: str(fd, "enrolledOn") || todayIso(), source: "manuel",
    parentName: str(fd, "parentName"),
    parentPhone: str(fd, "parentPhone"),
    parentEmail: str(fd, "parentEmail").toLowerCase(),
    birthdate: birthdate || null,
  });
  revalidatePath("/app/etudiants");
  const email = str(fd, "accountEmail");
  if (!email) return { ok: true };
  const account = await createStudentAccount(repo, centre.id, student, email);
  if (!account.ok) {
    return { ok: true, error: `Élève ajouté, mais compte non créé : ${account.error}` };
  }
  return { ok: true, email: account.user.email,
    temporaryPassword: account.temporaryPassword };
}

/** Archive l'élève (soft-delete) : l'historique est conservé. */
export async function deleteStudent(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().deleteStudent(centre.id, str(fd, "id"));
  revalidatePath("/app/etudiants");
}

export async function archiveStudent(fd: FormData) {
  return deleteStudent(fd);
}

export async function addTeacher(fd: FormData) {
  const { centre } = await requireAdmin();
  const name = str(fd, "name");
  if (name.length < 2) return;
  await getRepo().createTeacher(centre.id, {
    name,
    languages: str(fd, "languages").split(",").map((s) => s.trim()).filter(Boolean),
    email: str(fd, "email"),
  });
  revalidatePath("/app/enseignants");
}

export async function deleteTeacher(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().deleteTeacher(centre.id, str(fd, "id"));
  revalidatePath("/app/enseignants");
}

export async function addGroup(fd: FormData) {
  const { centre } = await requireAdmin();
  const parsed = z.object({
    name: z.string().min(2).max(80),
    language: z.string().min(2).max(40),
    level: z.enum(LEVELS),
    teacherId: z.string().optional(),
    room: z.string().max(40),
    capacity: z.coerce.number().int().min(1).max(200),
    monthlyFee: z.coerce.number().positive().max(1_000_000).optional(),
  }).safeParse({
    name: str(fd, "name"), language: str(fd, "language"),
    level: str(fd, "level"), teacherId: str(fd, "teacherId") || undefined,
    room: str(fd, "room"), capacity: str(fd, "capacity"),
    monthlyFee: str(fd, "monthlyFee") || undefined,
  });
  if (!parsed.success) return;
  const repo = getRepo();
  // L'enseignant doit appartenir au centre.
  let teacherId: string | null = null;
  if (parsed.data.teacherId) {
    const data = await repo.getCentreData(centre.id);
    if (data.teachers.some((t) => t.id === parsed.data.teacherId)) {
      teacherId = parsed.data.teacherId;
    }
  }
  await repo.createGroup(centre.id, {
    ...parsed.data, teacherId,
    monthlyFee: parsed.data.monthlyFee ?? null,
  });
  revalidatePath("/app/groupes");
}

export async function deleteGroup(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().deleteGroup(centre.id, str(fd, "id"));
  revalidatePath("/app/groupes");
}

export async function addSlot(fd: FormData) {
  const { centre } = await requireAdmin();
  const parsed = z.object({
    groupId: z.string().min(1),
    weekday: z.coerce.number().int().min(0).max(6),
    start: z.string().regex(/^\d{2}:\d{2}$/),
    end: z.string().regex(/^\d{2}:\d{2}$/),
  }).safeParse({
    groupId: str(fd, "groupId"), weekday: str(fd, "weekday"),
    start: str(fd, "start"), end: str(fd, "end"),
  });
  if (!parsed.success || parsed.data.end <= parsed.data.start) return;
  const repo = getRepo();
  const data = await repo.getCentreData(centre.id);
  if (!data.groups.some((g) => g.id === parsed.data.groupId)) return;
  await repo.createSlot(centre.id, parsed.data);
  revalidatePath("/app/emploi-du-temps");
}

export async function deleteSlot(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().deleteSlot(centre.id, str(fd, "id"));
  revalidatePath("/app/emploi-du-temps");
}

/**
 * Présence : admin et enseignant peuvent pointer leur séance.
 * Champs : sessionDate (YYYY-MM-DD, pas de futur), slotId optionnel
 * (séance précise, plusieurs par jour), present:<studentId> = "1"|"0"
 * pour les seuls élèves présents dans le formulaire.
 */
export async function saveAttendance(fd: FormData) {
  const { centre } = await requireUser();
  const sessionDate = str(fd, "sessionDate") || todayIso();
  const slotId = str(fd, "slotId") || null;
  const entries: {
    studentId: string; sessionDate: string; present: boolean;
    slotId: string | null;
  }[] = [];
  for (const [key, value] of fd.entries()) {
    if (key.startsWith("present:")) {
      entries.push({
        studentId: key.slice("present:".length),
        sessionDate, present: value === "1", slotId,
      });
    }
  }
  try {
    await recordAttendance(getRepo(), centre.id, entries);
  } catch {
    // Date invalide/future : rien n'est enregistré.
  }
  revalidatePath("/app/presence");
}

export async function addPayment(fd: FormData) {
  const { centre } = await requireAdmin();
  const parsed = z.object({
    studentId: z.string().min(1),
    amount: z.coerce.number().positive().max(1_000_000),
    label: z.string().max(80),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    paid: z.string().optional(),
    amountPaid: z.coerce.number().min(0).max(1_000_000).optional(),
  }).safeParse({
    studentId: str(fd, "studentId"), amount: str(fd, "amount"),
    label: str(fd, "label"), dueDate: str(fd, "dueDate"),
    paid: str(fd, "paid") || undefined,
    amountPaid: str(fd, "amountPaid") || undefined,
  });
  if (!parsed.success || !isValidIsoDate(parsed.data.dueDate)) return;
  const repo = getRepo();
  const data = await repo.getCentreData(centre.id);
  if (!data.students.some((s) => s.id === parsed.data.studentId)) return;
  const amountPaid = parsed.data.paid
    ? parsed.data.amount
    : Math.min(parsed.data.amountPaid ?? 0, parsed.data.amount);
  await repo.createPayment(centre.id, {
    studentId: parsed.data.studentId, amount: parsed.data.amount,
    amountPaid,
    label: parsed.data.label, dueDate: parsed.data.dueDate,
    paidOn: amountPaid >= parsed.data.amount ? todayIso() : null,
  });
  revalidatePath("/app/paiements");
}

/** Solde un paiement (no-op s'il est déjà soldé). */
export async function markPaid(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().markPaymentPaid(centre.id, str(fd, "id"), todayIso());
  revalidatePath("/app/paiements");
}

/** Versement partiel. Champs : id, amount (> 0, plafonné au solde). */
export async function recordPartialPayment(fd: FormData) {
  const { centre } = await requireAdmin();
  const amount = Number(str(fd, "amount").replace(",", "."));
  if (!(amount > 0)) return;
  await getRepo().recordPartialPayment(
    centre.id, str(fd, "id"), amount, todayIso());
  revalidatePath("/app/paiements");
}

/** Suppression douce (soft-delete) d'un paiement. */
export async function deletePayment(fd: FormData) {
  const { centre } = await requireAdmin();
  await getRepo().deletePayment(centre.id, str(fd, "id"));
  revalidatePath("/app/paiements");
}

/**
 * Génère les mensualités du mois pour les groupes avec monthlyFee.
 * Champ : month (YYYY-MM). Idempotent.
 */
export async function generateMonthlyFees(fd: FormData) {
  const { centre } = await requireAdmin();
  const month = str(fd, "month") || todayIso().slice(0, 7);
  try {
    await generateMonthlyFeesService(getRepo(), centre.id, month);
  } catch {
    // Mois invalide : rien n'est généré.
  }
  revalidatePath("/app/paiements");
}

export async function setLeadStatus(fd: FormData) {
  const { centre } = await requireAdmin();
  const status = str(fd, "status") as LeadStatus;
  if (!["nouveau", "contacte", "archive"].includes(status)) return;
  await getRepo().setLeadStatus(centre.id, str(fd, "id"), status);
  revalidatePath("/app/demandes");
}

/**
 * Conversion demande → élève inscrit en un clic (groupe choisi par
 * l'admin), avec création optionnelle du compte élève : le mot de
 * passe temporaire généré est retourné une seule fois à l'admin.
 */
export async function convertLead(
  _prev: AdminFormState, fd: FormData,
): Promise<AdminFormState> {
  const { centre } = await requireAdmin();
  const repo = getRepo();
  const groupId = str(fd, "groupId") || null;
  if (groupId) {
    const data = await repo.getCentreData(centre.id);
    if (!canEnrol(data, groupId).ok) {
      return { error: "Groupe complet : choisissez un autre groupe." };
    }
  }
  const student = await repo.convertLead(centre.id, str(fd, "id"), groupId);
  revalidatePath("/app/demandes");
  revalidatePath("/app/etudiants");
  if (!student) return { error: "Demande déjà convertie ou introuvable." };
  const email = str(fd, "accountEmail");
  if (!email) return { ok: true };
  const account = await createStudentAccount(repo, centre.id, student, email);
  if (!account.ok) {
    return { ok: true, error: `Élève inscrit, mais compte non créé : ${account.error}` };
  }
  return { ok: true, email: account.user.email,
    temporaryPassword: account.temporaryPassword };
}

/** Créer le compte d'un élève existant (e-mail + mot de passe généré). */
export async function createAccountForStudent(
  _prev: AdminFormState, fd: FormData,
): Promise<AdminFormState> {
  const { centre } = await requireAdmin();
  const repo = getRepo();
  const data = await repo.getCentreData(centre.id);
  const student = data.students.find((s) => s.id === str(fd, "studentId"));
  if (!student) return { error: "Élève introuvable dans ce centre." };
  const account = await createStudentAccount(
    repo, centre.id, student, str(fd, "accountEmail"));
  revalidatePath("/app/etudiants");
  if (!account.ok) return { error: account.error };
  return { ok: true, email: account.user.email,
    temporaryPassword: account.temporaryPassword };
}

/** Nouveau mot de passe temporaire pour un compte élève existant. */
export async function resetAccountPassword(
  _prev: AdminFormState, fd: FormData,
): Promise<AdminFormState> {
  const { centre } = await requireAdmin();
  const account = await resetStudentPassword(
    getRepo(), centre.id, str(fd, "studentId"));
  if (!account.ok) return { error: account.error };
  return { ok: true, email: account.user.email,
    temporaryPassword: account.temporaryPassword };
}

/** Créer un compte enseignant (rôle enseignant, même centre). */
export async function addTeamMember(fd: FormData) {
  const { centre } = await requireAdmin();
  const parsed = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    password: z.string().min(8).max(200),
  }).safeParse({ name: str(fd, "name"), email: str(fd, "email"), password: str(fd, "password") });
  if (!parsed.success) redirect("/app/equipe?erreur=champs");
  const repo = getRepo();
  const email = parsed.data.email.toLowerCase();
  if (await repo.findUserByEmail(email)) redirect("/app/equipe?erreur=email-pris");
  try {
    await repo.createUser({
      centreId: centre.id, email, name: parsed.data.name, role: "enseignant", studentId: null,
      passwordHash: await hashPassword(parsed.data.password),
    });
  } catch {
    redirect("/app/equipe?erreur=email-pris");
  }
  revalidatePath("/app/equipe");
}

// ------------------------------------------------- compte connecté (réglages)

/**
 * Génère un nouveau jeu de codes de récupération pour le compte
 * connecté (admin/enseignant). Les anciens codes sont invalidés.
 * Les codes sont retournés en clair UNE seule fois : l'UI doit les
 * afficher immédiatement et ne jamais les stocker.
 */
export async function generateRecoveryCodesAction(): Promise<
  { ok: true; codes: string[] } | { ok: false; error: string }
> {
  const { user } = await requireUser();
  try {
    const codes = await generateRecoveryCodes(getRepo(), user.id);
    return { ok: true, codes };
  } catch {
    return { ok: false, error: "Génération impossible. Réessayez." };
  }
}

/**
 * Changement de mot de passe du compte connecté.
 * Champs : currentPassword, newPassword (8 caractères minimum).
 * Toutes les sessions sont coupées, puis une session fraîche est
 * ouverte pour l'appareil courant (rotation).
 */
export async function changePasswordAction(
  fd: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const { user } = await requireUser();
  const result = await changePassword(
    getRepo(), user, str(fd, "currentPassword"), str(fd, "newPassword"));
  if (!result.ok) return { ok: false, error: result.error };
  const token = await createSession(getRepo(), user.id);
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  return { ok: true };
}
