/**
 * Tests des deux nouveautés : demande d'inscription publique et
 * compte/espace élève (création par l'admin, connexion, isolation
 * stricte entre élèves et vis-à-vis du back-office).
 */
import { describe, expect, it } from "vitest";
import {
  createSession, hashPassword, userFromToken, verifyPassword,
} from "@/lib/auth";
import { MemoryRepository } from "@/lib/db/memory";
import {
  DEMO_STUDENT_EMAIL, DEMO_STUDENT_PASSWORD, ensureDemoCentre,
  ensureDemoStudentAccount,
} from "@/lib/db/seed-demo";
import { createInscriptionLead } from "@/lib/services";
import {
  createStudentAccount, generateTemporaryPassword, resetStudentPassword,
} from "@/lib/student-account";

async function fixture() {
  const repo = new MemoryRepository();
  const centre = await repo.createCentre({
    name: "Centre Test", slug: "centre-test", city: "", description: "",
    isDemo: false,
  });
  const teacher = await repo.createTeacher(centre.id, {
    name: "Mme Test", languages: ["Anglais"], email: "",
  });
  const group = await repo.createGroup(centre.id, {
    name: "Anglais A1", language: "Anglais", level: "A1",
    teacherId: teacher.id, room: "Salle 1", capacity: 10,
  });
  await repo.createSlot(centre.id, {
    groupId: group.id, weekday: 0, start: "09:00", end: "11:00",
  });
  const sara = await repo.createStudent(centre.id, {
    name: "Sara Exemple", groupId: group.id, phone: "",
    enrolledOn: "2026-09-01", source: "manuel",
  });
  const omar = await repo.createStudent(centre.id, {
    name: "Omar Exemple", groupId: group.id, phone: "",
    enrolledOn: "2026-09-01", source: "manuel",
  });
  await repo.setAttendance(centre.id, [
    { studentId: sara.id, sessionDate: "2026-12-21", present: true },
    { studentId: sara.id, sessionDate: "2026-12-28", present: false },
    { studentId: omar.id, sessionDate: "2026-12-21", present: false },
  ]);
  await repo.createPayment(centre.id, {
    studentId: sara.id, amount: 500, label: "Mensualité",
    dueDate: "2027-01-05", paidOn: null,
  });
  await repo.createPayment(centre.id, {
    studentId: omar.id, amount: 900, label: "Mensualité",
    dueDate: "2027-01-05", paidOn: null,
  });
  return { repo, centre, group, sara, omar };
}

describe("Demande d'inscription publique", () => {
  it("arrive dans Demandes avec tous les détails, puis se convertit", async () => {
    const { repo, centre, group } = await fixture();
    const lead = await createInscriptionLead(repo, centre.id, {
      studentName: "Lina Exemple", birthDate: "2014-03-02", age: null,
      parentName: "Parent Exemple", phone: "+212612345678",
      email: "lina@example.com", language: "Anglais", level: "A1",
      note: "Disponible le samedi",
    }, "INS-TEST01");
    expect(lead.kind).toBe("inscription");
    expect(lead.status).toBe("nouveau");
    expect(lead.detail).toMatchObject({
      birthDate: "2014-03-02", language: "Anglais", level: "A1",
      note: "Disponible le samedi",
    });
    const data = await repo.getCentreData(centre.id);
    expect(data.leads).toHaveLength(1);

    const student = await repo.convertLead(centre.id, lead.id, group.id);
    expect(student?.name).toBe("Lina Exemple");
    expect(student?.source).toBe("inscription");
    expect(student?.groupId).toBe(group.id);
    expect(await repo.convertLead(centre.id, lead.id, group.id)).toBeNull();
  });
});

describe("Compte et espace élève", () => {
  it("mot de passe temporaire fort et lisible", () => {
    const pwd = generateTemporaryPassword();
    expect(pwd).toMatch(/^[A-Za-z0-9]{4}(-[A-Za-z0-9]{4}){3}$/);
    expect(generateTemporaryPassword()).not.toBe(pwd);
  });

  it("création par l'admin, connexion, doublons refusés", async () => {
    const { repo, centre, sara } = await fixture();
    const created = await createStudentAccount(
      repo, centre.id, sara, "Sara@Example.com");
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.user.role).toBe("eleve");
    expect(created.user.studentId).toBe(sara.id);
    expect(created.user.email).toBe("sara@example.com");
    // Seul le hash bcrypt est stocké, jamais le mot de passe en clair.
    expect(created.user.passwordHash).not.toContain(created.temporaryPassword);
    expect(await verifyPassword(
      created.temporaryPassword, created.user.passwordHash)).toBe(true);
    expect(await verifyPassword("faux", created.user.passwordHash)).toBe(false);

    // Session : l'élève connecté est bien reconnu avec son rôle.
    const token = await createSession(repo, created.user.id);
    const sessionUser = await userFromToken(repo, token);
    expect(sessionUser?.role).toBe("eleve");
    expect(sessionUser?.studentId).toBe(sara.id);

    // Un seul compte par élève, un seul compte par e-mail.
    expect((await createStudentAccount(
      repo, centre.id, sara, "autre@example.com")).ok).toBe(false);
    const { omar } = await fixture(); // autre centre : fiche étrangère
    expect((await createStudentAccount(
      repo, centre.id, omar, "omar@example.com")).ok).toBe(false);
  });

  it("espace élève : uniquement ses séances, présence et paiements", async () => {
    const { repo, centre, sara, omar } = await fixture();
    const space = await repo.getStudentSpace(centre.id, sara.id);
    expect(space?.student.name).toBe("Sara Exemple");
    expect(space?.group?.name).toBe("Anglais A1");
    expect(space?.group?.level).toBe("A1");
    expect(space?.teacher?.name).toBe("Mme Test");
    expect(space?.slots).toHaveLength(1);
    expect(space?.slots[0]).toMatchObject({ weekday: 0, start: "09:00" });
    expect(space?.attendance).toHaveLength(2);
    expect(space?.attendance.every((a) => a.studentId === sara.id)).toBe(true);
    expect(space?.payments).toHaveLength(1);
    expect(space?.payments[0].amount).toBe(500);

    // L'autre élève ne voit que ses propres données.
    const omarSpace = await repo.getStudentSpace(centre.id, omar.id);
    expect(omarSpace?.attendance).toHaveLength(1);
    expect(omarSpace?.payments[0].amount).toBe(900);

    // Centre étranger ou élève inconnu : rien.
    expect(await repo.getStudentSpace("autre-centre", sara.id)).toBeNull();
    expect(await repo.getStudentSpace(centre.id, "inconnu")).toBeNull();
  });

  it("réinitialisation : nouveau mot de passe, anciennes sessions coupées", async () => {
    const { repo, centre, sara } = await fixture();
    const created = await createStudentAccount(
      repo, centre.id, sara, "sara@example.com");
    if (!created.ok) throw new Error("création refusée");
    const token = await createSession(repo, created.user.id);
    expect(await userFromToken(repo, token)).not.toBeNull();

    const reset = await resetStudentPassword(repo, centre.id, sara.id);
    expect(reset.ok).toBe(true);
    if (!reset.ok) return;
    expect(reset.temporaryPassword).not.toBe(created.temporaryPassword);
    expect(await userFromToken(repo, token)).toBeNull(); // session coupée
    const user = await repo.findUserByEmail("sara@example.com");
    expect(await verifyPassword(
      reset.temporaryPassword, user!.passwordHash)).toBe(true);
    expect(await verifyPassword(
      created.temporaryPassword, user!.passwordHash)).toBe(false);

    // Centre étranger : refusé.
    expect((await resetStudentPassword(repo, "autre", sara.id)).ok).toBe(false);
  });

  it("compte élève démo créé même si le centre démo existe déjà", async () => {
    const repo = new MemoryRepository();
    const demo = await ensureDemoCentre(repo, await hashPassword("demo-test"));
    await ensureDemoStudentAccount(
      repo, await hashPassword(DEMO_STUDENT_PASSWORD));
    await ensureDemoStudentAccount(
      repo, await hashPassword(DEMO_STUDENT_PASSWORD)); // idempotent
    const user = await repo.findUserByEmail(DEMO_STUDENT_EMAIL);
    expect(user?.role).toBe("eleve");
    expect(user?.centreId).toBe(demo.id);
    expect(user?.studentId).toBeTruthy();
    expect(await verifyPassword(DEMO_STUDENT_PASSWORD, user!.passwordHash))
      .toBe(true);
    const space = await repo.getStudentSpace(demo.id, user!.studentId!);
    expect(space?.group).not.toBeNull();
    expect(space?.attendance.length).toBeGreaterThan(0);
    expect(space?.payments.length).toBeGreaterThan(0);
    const users = await repo.listUsers(demo.id);
    expect(users.filter((u) => u.role === "eleve")).toHaveLength(1);
  });
});
