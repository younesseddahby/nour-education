/**
 * Tests de la passe logique : réservation datée, inscription sans
 * oracle, rôles, paiements partiels/mensualités, seeding démo gaté,
 * présence multi-séances, codes de récupération, parseur vocal étendu,
 * exports/WhatsApp, throttling login, session inactive.
 */
import { describe, expect, it } from "vitest";
import {
  checkLoginThrottle, createSession, hashPassword, hashToken,
  loginThrottleKey, recordLoginFailure, recordLoginSuccess,
  userFromToken, verifyPassword,
} from "@/lib/auth";
import { isDemoSeedingEnabled } from "@/lib/db";
import { MemoryRepository } from "@/lib/db/memory";
import { BookingConflictError } from "@/lib/db/repository";
import {
  absenceMessage, alertsForRole, attendanceCsv, centreDataForRole,
  dashboardForRole, fromCentimes, getPaymentReceipt, leadFollowUpMessage,
  paymentBalance, paymentStatus, paymentSummary, paymentsCsv,
  studentBalance, toCentimes, whatsappLink,
} from "@/lib/domain/kalima";
import {
  BookingEngine, extractName, extractPhone, extractTime, normalize,
} from "@/lib/domain/sawtna";
import type { CentreData } from "@/lib/domain/types";
import {
  changePassword, generateRecoveryCodes, recoveryCodesRemaining,
  resetPasswordWithRecoveryCode,
} from "@/lib/recovery";
import {
  bookedSlots, generateMonthlyFees, nextDateForDay, recordAttendance,
  registerCentre, validateAttendanceDate, validateBookingDate,
} from "@/lib/services";

async function centreWithStudent() {
  const repo = new MemoryRepository();
  const centre = await repo.createCentre({
    name: "Centre Test", slug: "centre-test", city: "", description: "",
    isDemo: false,
  });
  const group = await repo.createGroup(centre.id, {
    name: "Anglais A1", language: "Anglais", level: "A1",
    teacherId: null, room: "Salle 1", capacity: 10, monthlyFee: 300,
  });
  const student = await repo.createStudent(centre.id, {
    name: "Sara Exemple", groupId: group.id, phone: "0612345678",
    enrolledOn: "2026-09-01", source: "manuel",
    parentName: "Parent Exemple", parentPhone: "0612345678",
  });
  return { repo, centre, group, student };
}

describe("Réservation datée", () => {
  const today = "2026-12-21"; // lundi
  it("valide date future + jour cohérent, refuse passé et incohérence", () => {
    expect(validateBookingDate("jeudi", "2026-12-24", today))
      .toEqual({ ok: true, dayDate: "2026-12-24" });
    expect(validateBookingDate("jeudi", "2026-12-17", today).ok).toBe(false); // passé
    expect(validateBookingDate("jeudi", "2026-12-25", today).ok).toBe(false); // vendredi
    expect(validateBookingDate("jeudi", "2026-02-30", today).ok).toBe(false); // irréelle
    expect(validateBookingDate("jeudi", null, today))
      .toEqual({ ok: true, dayDate: "2026-12-24" }); // rétrocompatibilité
    expect(nextDateForDay("lundi", today)).toBe("2026-12-21");
  });

  it("double-booking refusé à la même date, libre la semaine suivante", async () => {
    const { repo, centre } = await centreWithStudent();
    const lead = {
      kind: "reservation" as const, status: "nouveau" as const,
      studentName: "Visiteur", parentName: "", phone: "0612345678",
      email: "", reference: "RES-1", convertedStudentId: null,
      detail: { day: "jeudi", dayDate: "2026-12-24", time: "14:00" },
    };
    await repo.createLead(centre.id, lead);
    await expect(repo.createLead(centre.id, { ...lead, reference: "RES-2" }))
      .rejects.toBeInstanceOf(BookingConflictError);
    // Semaine suivante : libre.
    await repo.createLead(centre.id, {
      ...lead, reference: "RES-3",
      detail: { day: "jeudi", dayDate: "2026-12-31", time: "14:00" },
    });
    const booked = await bookedSlots(repo, centre.id);
    expect(booked.has("2026-12-24|14:00")).toBe(true);
    expect(booked.has("jeudi|14:00")).toBe(false); // plus de blocage hebdo
    // Archiver libère le créneau.
    const data = await repo.getCentreData(centre.id);
    await repo.setLeadStatus(centre.id, data.leads[0].id, "archive");
    await repo.createLead(centre.id, { ...lead, reference: "RES-4" });
  });

  it("moteur vocal : réservation datée ne bloque que cette date", () => {
    const monday = new Date("2026-12-21T10:00:00");
    const e = new BookingEngine({
      centreName: "Centre Test", today: monday,
      booked: new Set(["2026-12-24|14:00"]),
    });
    e.start();
    e.handle("anglais débutant jeudi");
    const r = e.handle("14h");
    expect(r.message).toContain("n'est plus disponible");
    expect(e.booking.time).toBeNull();
    const r2 = e.handle("15h30");
    expect(e.booking.time).toBe("15:30");
    expect(r2.state).toBe("name");
  });
});

describe("Inscription centre", () => {
  it("crée centre + admin + codes, doublon e-mail sans rien créer", async () => {
    const repo = new MemoryRepository();
    const input = {
      centreName: "Centre Les Oliviers", city: "Errachidia",
      name: "Admin", email: "Admin@Example.com", password: "motdepasse-test",
    };
    const created = await registerCentre(repo, input);
    expect(created.status).toBe("created");
    if (created.status !== "created") return;
    expect(created.centre.slug).toBe("centre-les-oliviers");
    expect(created.recoveryCodes).toHaveLength(8);
    expect(await recoveryCodesRemaining(repo, created.user.id)).toBe(8);

    const again = await registerCentre(repo, input);
    expect(again.status).toBe("email_taken");
    expect(await repo.listCentres()).toHaveLength(1); // aucun orphelin

    // Même nom de centre, autre e-mail : slug suffixé, pas de 500.
    const other = await registerCentre(repo, {
      ...input, email: "autre@example.com",
    });
    expect(other.status).toBe("created");
    if (other.status === "created") {
      expect(other.centre.slug).toBe("centre-les-oliviers-2");
    }
  });
});

describe("Codes de récupération + mot de passe", () => {
  it("reset par code : usage unique, sessions coupées, échec générique", async () => {
    const repo = new MemoryRepository();
    const created = await registerCentre(repo, {
      centreName: "Centre Récup", city: "", name: "Admin",
      email: "admin@example.com", password: "ancien-motdepasse",
    });
    if (created.status !== "created") throw new Error("register failed");
    const token = await createSession(repo, created.user.id);
    const code = created.recoveryCodes[0];

    expect((await resetPasswordWithRecoveryCode(
      repo, "admin@example.com", "XXXX-XXXX-XXXX", "nouveau-motdepasse")).ok)
      .toBe(false);
    expect((await resetPasswordWithRecoveryCode(
      repo, "inconnu@example.com", code, "nouveau-motdepasse")).ok)
      .toBe(false);
    // Saisie sans tirets / minuscules acceptée.
    const ok = await resetPasswordWithRecoveryCode(
      repo, "admin@example.com", code.toLowerCase().replace(/-/g, ""),
      "nouveau-motdepasse");
    expect(ok.ok).toBe(true);
    expect(await userFromToken(repo, token)).toBeNull(); // sessions coupées
    const user = await repo.findUserByEmail("admin@example.com");
    expect(await verifyPassword("nouveau-motdepasse", user!.passwordHash))
      .toBe(true);
    // Code consommé : réutilisation refusée.
    expect((await resetPasswordWithRecoveryCode(
      repo, "admin@example.com", code, "encore-un-autre")).ok).toBe(false);
    expect(await recoveryCodesRemaining(repo, created.user.id)).toBe(7);
    // Seuls les hashes sont stockés.
    const stored = await repo.listRecoveryCodes(created.user.id);
    expect(stored.every((c) => !created.recoveryCodes.includes(c.codeHash)))
      .toBe(true);
  });

  it("régénération invalide les anciens codes ; changePassword vérifie l'actuel", async () => {
    const repo = new MemoryRepository();
    const centre = await repo.createCentre({
      name: "C", slug: "c", city: "", description: "", isDemo: false,
    });
    const user = await repo.createUser({
      centreId: centre.id, email: "prof@example.com", name: "Prof",
      role: "enseignant", studentId: null,
      passwordHash: await hashPassword("motdepasse-actuel"),
    });
    const first = await generateRecoveryCodes(repo, user.id);
    const second = await generateRecoveryCodes(repo, user.id);
    expect((await resetPasswordWithRecoveryCode(
      repo, "prof@example.com", first[0], "nouveau-motdepasse")).ok)
      .toBe(false);
    expect((await changePassword(repo, user, "faux", "nouveau-motdepasse")).ok)
      .toBe(false);
    expect((await changePassword(
      repo, user, "motdepasse-actuel", "nouveau-motdepasse")).ok).toBe(true);
    expect((await resetPasswordWithRecoveryCode(
      repo, "prof@example.com", second[0], "motdepasse-final")).ok).toBe(true);
  });
});

describe("Rôles : aucune fuite paiements/demandes vers l'enseignant", () => {
  it("alertsForRole, centreDataForRole, dashboardForRole", async () => {
    const { repo, centre, student } = await centreWithStudent();
    await repo.createPayment(centre.id, {
      studentId: student.id, amount: 300, label: "Mensualité",
      dueDate: "2026-12-01", paidOn: null,
    });
    await repo.createLead(centre.id, {
      kind: "test", status: "nouveau", studentName: "Lead",
      parentName: "", phone: "", email: "", detail: {},
      reference: "TEST-1", convertedStudentId: null,
    });
    const data = await repo.getCentreData(centre.id);
    const today = "2026-12-21";
    const teacherAlerts = alertsForRole(data, today, "enseignant");
    expect(teacherAlerts.some((a) => a.kind === "paiement_en_retard"))
      .toBe(false);
    expect(alertsForRole(data, today, "admin")
      .some((a) => a.kind === "paiement_en_retard")).toBe(true);
    expect(alertsForRole(data, today, "eleve")).toEqual([]);

    const teacherData = centreDataForRole(data, "enseignant");
    expect(teacherData.payments).toEqual([]);
    expect(teacherData.leads).toEqual([]);
    expect(teacherData.students).toHaveLength(1);

    const dash = dashboardForRole(data, today, "enseignant");
    expect(dash.payments.overdue).toBe(0);
    expect(dash.nbNewLeads).toBe(0);
    expect(dashboardForRole(data, today, "admin").nbNewLeads).toBe(1);
  });
});

describe("Paiements partiels, soldes, mensualités", () => {
  it("centimes exacts, statut partiel, markPaid sans écrasement", async () => {
    expect(toCentimes(0.1 + 0.2)).toBe(30);
    expect(fromCentimes(toCentimes(19.99))).toBe(19.99);
    const { repo, centre, student } = await centreWithStudent();
    const payment = await repo.createPayment(centre.id, {
      studentId: student.id, amount: 300, label: "Mensualité",
      dueDate: "2026-12-05", paidOn: null,
    });
    await expect(repo.createPayment(centre.id, {
      studentId: student.id, amount: 0, label: "",
      dueDate: "2026-12-05", paidOn: null,
    })).rejects.toThrow();

    const partial = await repo.recordPartialPayment(
      centre.id, payment.id, 120.5, "2026-12-10");
    expect(partial?.amountPaid).toBe(120.5);
    expect(partial?.paidOn).toBeNull();
    expect(paymentBalance(partial!)).toBe(179.5);
    expect(paymentStatus(partial!, "2026-12-21")).toBe("partiel");

    expect(await repo.markPaymentPaid(centre.id, payment.id, "2026-12-15"))
      .toBe(true);
    // Déjà soldé : no-op, paidOn d'origine conservé.
    expect(await repo.markPaymentPaid(centre.id, payment.id, "2026-12-20"))
      .toBe(false);
    const data = await repo.getCentreData(centre.id);
    expect(data.payments[0].paidOn).toBe("2026-12-15");
    expect(data.payments[0].amountPaid).toBe(300);
    expect(studentBalance(data, student.id)).toBe(0);
    expect(paymentSummary(data, "2026-12-21").paid).toBe(300);
    expect(await repo.recordPartialPayment(centre.id, payment.id, 10, "2026-12-21"))
      .toBeNull();
  });

  it("soft-delete : exclu des données, pas de résurrection", async () => {
    const { repo, centre, student } = await centreWithStudent();
    const payment = await repo.createPayment(centre.id, {
      studentId: student.id, amount: 100, label: "",
      dueDate: "2026-12-05", paidOn: null,
    });
    expect(await repo.deletePayment(centre.id, payment.id)).toBe(true);
    expect(await repo.deletePayment(centre.id, payment.id)).toBe(false);
    expect((await repo.getCentreData(centre.id)).payments).toHaveLength(0);
    expect(await repo.markPaymentPaid(centre.id, payment.id, "2026-12-21"))
      .toBe(false);
  });

  it("mensualités générées : idempotentes par élève+mois", async () => {
    const { repo, centre, student } = await centreWithStudent();
    const first = await generateMonthlyFees(repo, centre.id, "2027-01");
    expect(first).toEqual({ created: 1, skipped: 0 });
    const second = await generateMonthlyFees(repo, centre.id, "2027-01");
    expect(second).toEqual({ created: 0, skipped: 1 });
    const data = await repo.getCentreData(centre.id);
    expect(data.payments).toHaveLength(1);
    expect(data.payments[0]).toMatchObject({
      studentId: student.id, amount: 300, monthKey: "2027-01",
      dueDate: "2027-01-05",
    });
    // Même après soft-delete, régénérer ne recrée pas la mensualité.
    await repo.deletePayment(centre.id, data.payments[0].id);
    expect(await generateMonthlyFees(repo, centre.id, "2027-01"))
      .toEqual({ created: 0, skipped: 1 });
    await expect(generateMonthlyFees(repo, centre.id, "2027-13"))
      .rejects.toThrow();
  });

  it("reçu de paiement", async () => {
    const { repo, centre, student } = await centreWithStudent();
    const payment = await repo.createPayment(centre.id, {
      studentId: student.id, amount: 300, amountPaid: 100, label: "M",
      dueDate: "2026-12-05", paidOn: null,
    });
    const data = await repo.getCentreData(centre.id);
    const receipt = getPaymentReceipt(data, payment.id, centre.name, "2026-12-21");
    expect(receipt).toMatchObject({
      amount: 300, amountPaid: 100, balance: 200, status: "partiel",
    });
    expect(receipt?.student?.name).toBe("Sara Exemple");
    expect(getPaymentReceipt(data, "inconnu", centre.name)).toBeNull();
  });
});

describe("Présence multi-séances + archivage élève", () => {
  it("plusieurs séances le même jour, dates validées", async () => {
    const { repo, centre, group, student } = await centreWithStudent();
    const slotA = await repo.createSlot(centre.id, {
      groupId: group.id, weekday: 0, start: "09:00", end: "11:00",
    });
    const slotB = await repo.createSlot(centre.id, {
      groupId: group.id, weekday: 0, start: "14:00", end: "16:00",
    });
    await repo.setAttendance(centre.id, [
      { studentId: student.id, sessionDate: "2026-12-21", present: true, slotId: slotA.id },
      { studentId: student.id, sessionDate: "2026-12-21", present: false, slotId: slotB.id },
      { studentId: student.id, sessionDate: "2026-12-21", present: true },
    ]);
    let data = await repo.getCentreData(centre.id);
    expect(data.attendance).toHaveLength(3);
    // Upsert sur la même séance, pas de doublon.
    await repo.setAttendance(centre.id, [
      { studentId: student.id, sessionDate: "2026-12-21", present: false, slotId: slotA.id },
    ]);
    data = await repo.getCentreData(centre.id);
    expect(data.attendance).toHaveLength(3);
    expect(data.attendance.find((a) => a.slotId === slotA.id)?.present)
      .toBe(false);

    expect(validateAttendanceDate("2026-12-21", "2026-12-21")).toBe(true);
    expect(validateAttendanceDate("2026-12-22", "2026-12-21")).toBe(false);
    expect(validateAttendanceDate("21/12/2026", "2026-12-21")).toBe(false);
    await expect(recordAttendance(repo, centre.id, [
      { studentId: student.id, sessionDate: "2027-01-01", present: true },
    ], "2026-12-21")).rejects.toThrow();
  });

  it("deleteStudent archive : exclu des listes, historique conservé", async () => {
    const { repo, centre, student } = await centreWithStudent();
    await repo.createPayment(centre.id, {
      studentId: student.id, amount: 100, label: "",
      dueDate: "2026-12-05", paidOn: null,
    });
    expect(await repo.deleteStudent(centre.id, student.id)).toBe(true);
    expect(await repo.deleteStudent(centre.id, student.id)).toBe(false);
    const data = await repo.getCentreData(centre.id);
    expect(data.students).toHaveLength(0);
    expect(data.payments).toHaveLength(1); // historique financier conservé
  });

  it("convertLead reprend parent + naissance", async () => {
    const { repo, centre, group } = await centreWithStudent();
    const lead = await repo.createLead(centre.id, {
      kind: "inscription", status: "nouveau", studentName: "Lina Exemple",
      parentName: "Parent Lina", phone: "+212612345678",
      email: "parent@example.com",
      detail: { birthDate: "2014-03-02", age: null },
      reference: "INS-1", convertedStudentId: null,
    });
    const student = await repo.convertLead(centre.id, lead.id, group.id);
    expect(student).toMatchObject({
      parentName: "Parent Lina", parentEmail: "parent@example.com",
      parentPhone: "+212612345678", birthdate: "2014-03-02",
    });
  });
});

describe("Seeding démo gaté", () => {
  it("jamais en production sans SEED_DEMO=true", () => {
    expect(isDemoSeedingEnabled({})).toBe(true);
    expect(isDemoSeedingEnabled(
      { DATABASE_URL: "postgres://x" })).toBe(false);
    expect(isDemoSeedingEnabled(
      { DATABASE_URL: "postgres://x", SEED_DEMO: "true" }))
      .toBe(true);
    expect(isDemoSeedingEnabled(
      { DATABASE_URL: "postgres://x", SEED_DEMO: "1" }))
      .toBe(false);
  });
});

describe("Login : throttling + session inactive", () => {
  it("verrouillage exponentiel après 5 échecs, reset au succès", () => {
    const key = loginThrottleKey("a@example.com", "1.2.3.4");
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) {
      expect(recordLoginFailure(key, t0 + i)).toBe(0);
    }
    expect(checkLoginThrottle(key, t0).allowed).toBe(true);
    expect(recordLoginFailure(key, t0)).toBe(30_000);
    expect(checkLoginThrottle(key, t0 + 1000).allowed).toBe(false);
    expect(checkLoginThrottle(key, t0 + 31_000).allowed).toBe(true);
    expect(recordLoginFailure(key, t0 + 31_000)).toBe(60_000);
    recordLoginSuccess(key);
    expect(checkLoginThrottle(key, t0 + 31_000).allowed).toBe(true);
  });

  it("session inactive > 48 h refusée, active prolongée (touch throttlé)", async () => {
    const repo = new MemoryRepository();
    const centre = await repo.createCentre({
      name: "C", slug: "c2", city: "", description: "", isDemo: false,
    });
    const user = await repo.createUser({
      centreId: centre.id, email: "a@example.com", name: "A",
      role: "admin", studentId: null,
      passwordHash: await hashPassword("motdepasse-test"),
    });
    const token = await createSession(repo, user.id);
    const session = await repo.findSession(hashToken(token));
    const created = new Date(session!.createdAt).getTime();
    // 1 h plus tard : valide, lastSeenAt mis à jour.
    expect(await userFromToken(repo, token, new Date(created + 3_600_000)))
      .not.toBeNull();
    expect((await repo.findSession(hashToken(token)))!.lastSeenAt)
      .toBe(new Date(created + 3_600_000).toISOString());
    // 49 h après la dernière activité : refusée et supprimée.
    expect(await userFromToken(
      repo, token, new Date(created + 3_600_000 + 49 * 3_600_000))).toBeNull();
    expect(await repo.findSession(hashToken(token))).toBeNull();
  });
});

describe("Parseur vocal étendu", () => {
  it("heures :15/:45 et minutes dictées", () => {
    expect(extractTime(normalize("jeudi à 14h15"))).toBe("14:15");
    expect(extractTime(normalize("à 9h45"))).toBe("09:45");
    expect(extractTime(normalize("quatorze heures quinze"))).toBe("14:15");
    expect(extractTime(normalize("deux heures et quart de l'après-midi")))
      .toBe("14:15");
    expect(extractTime(normalize("trois heures moins le quart de l'après-midi")))
      .toBe("14:45");
    expect(extractTime(normalize("dix heures et demie"))).toBe("10:30");
    expect(extractTime(normalize("midi et demie"))).toBe("12:30");
    expect(extractTime(normalize("quatorze heures quarante cinq")))
      .toBe("14:45");
  });

  it("téléphone dicté : paires françaises, darija, arabe", () => {
    expect(extractPhone(
      "zero six douze trente quatre cinquante six soixante dix huit"))
      .toBe("0612345678");
    expect(extractPhone("zéro sept vingt et un quarante cinq"))
      .toBeNull(); // incomplet
    expect(extractPhone(
      "sifr setta wahed jouj tlata reb3a khamsa setta seb3a tmanya"))
      .toBe("0612345678");
    expect(extractPhone("06 douze trente quatre cinquante six soixante dix huit"))
      .toBe("0612345678");
    expect(extractPhone("٠٦١٢٣٤٥٦٧٨")).toBe("0612345678");
    expect(extractPhone("صفر ستة واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية"))
      .toBe("0612345678");
  });

  it("noms en script arabe", () => {
    expect(extractName("اسمي سارة بنعلي")).toBe("سارة بنعلي");
    expect(extractName("أنا يوسف العلمي")).toBe("يوسف العلمي");
    const e = new BookingEngine({
      centreName: "Centre Test", today: new Date("2026-12-21T10:00:00"),
    });
    e.start();
    e.handle("الإنجليزية");
    expect(e.booking.course).toBe("anglais");
    e.handle("مبتدئ");
    expect(e.booking.level).toBe("debutant");
    e.handle("الخميس");
    expect(e.booking.day).toBe("jeudi");
    e.handle("14h");
    e.handle("اسمي سارة بنعلي");
    expect(e.booking.name).toBe("سارة بنعلي");
    const confirm = e.handle("0612345678");
    expect(confirm.state).toBe("confirm");
    expect(e.handle("نعم").state).toBe("done");
  });
});

describe("Exports et WhatsApp", () => {
  it("CSV paiements/présence, lien wa.me, messages", async () => {
    const { repo, centre, group, student } = await centreWithStudent();
    const slot = await repo.createSlot(centre.id, {
      groupId: group.id, weekday: 0, start: "09:00", end: "11:00",
    });
    await repo.setAttendance(centre.id, [
      { studentId: student.id, sessionDate: "2026-12-21", present: false, slotId: slot.id },
    ]);
    await repo.createPayment(centre.id, {
      studentId: student.id, amount: 300, amountPaid: 100,
      label: "Mensualité", dueDate: "2026-12-05", paidOn: null,
    });
    const lead = await repo.createLead(centre.id, {
      kind: "reservation", status: "nouveau", studentName: "Sara Exemple",
      parentName: "Parent Exemple", phone: "0612345678", email: "",
      detail: { day: "jeudi", dayDate: "2026-12-24", time: "14:00" },
      reference: "RES-XYZ", convertedStudentId: null,
    });
    const data: CentreData = await repo.getCentreData(centre.id);

    const payments = paymentsCsv(data, "2026-12-21");
    expect(payments).toContain("Sara Exemple");
    expect(payments).toContain("300.00;100.00;200.00");
    expect(payments).toContain("partiel");
    const attendance = attendanceCsv(data);
    expect(attendance).toContain("2026-12-21;Sara Exemple");
    expect(attendance).toContain("non");

    expect(whatsappLink("06 12 34 56 78", "Bonjour !"))
      .toBe("https://wa.me/212612345678?text=Bonjour%20!");
    expect(whatsappLink("+212612345678", "x"))
      .toBe("https://wa.me/212612345678?text=x");
    expect(whatsappLink("123", "x")).toBe("");

    expect(absenceMessage(data, student, centre.name, "2026-12-21"))
      .toContain("Sara Exemple");
    expect(leadFollowUpMessage(lead, centre.name)).toContain("RES-XYZ");
  });
});
