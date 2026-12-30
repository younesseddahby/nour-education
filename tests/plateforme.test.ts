/**
 * Tests : moteurs portés de phase 1 (Kalima/Manara/Sawtna), auth,
 * isolation multi-centre (deux centres, aucune fuite), conversion lead,
 * anti-abus. Aucun serveur PostgreSQL requis : repository mémoire.
 */
import { describe, expect, it } from "vitest";
import {
  createSession, hashPassword, hashToken, userFromToken, verifyPassword,
} from "@/lib/auth";
import { MemoryRepository } from "@/lib/db/memory";
import { ensureDemoCentre } from "@/lib/db/seed-demo";
import {
  alerts, canEnrol, dashboard, paymentStatus, scheduleConflicts,
  searchStudents, studentsCsv,
} from "@/lib/domain/kalima";
import {
  grade, normalizePhone, QUESTION_BANK, recommend, selectQuestions,
} from "@/lib/domain/manara";
import { BookingEngine, extractPhone, extractTime, normalize } from "@/lib/domain/sawtna";
import type { CentreData } from "@/lib/domain/types";
import { rateLimit, slugify } from "@/lib/services";

const emptyData = (): CentreData => ({
  teachers: [], groups: [], students: [], slots: [],
  attendance: [], payments: [], leads: [],
});

describe("Kalima — moteur phase 1 porté", () => {
  const today = "2026-12-26";
  function fixture(): CentreData {
    const d = emptyData();
    d.teachers.push({ id: "t1", centreId: "c", name: "Mme X", languages: ["Anglais"], email: "", createdAt: "", updatedAt: "" });
    d.groups.push(
      { id: "g1", centreId: "c", name: "Anglais A1", language: "Anglais", level: "A1", teacherId: "t1", room: "Salle 1", capacity: 2, monthlyFee: null, createdAt: "", updatedAt: "" },
      { id: "g2", centreId: "c", name: "Anglais A2", language: "Anglais", level: "A2", teacherId: "t1", room: "Salle 1", capacity: 10, monthlyFee: null, createdAt: "", updatedAt: "" },
    );
    d.students.push(
      { id: "s1", centreId: "c", name: "Sara Exemple", groupId: "g1", phone: "", enrolledOn: "2026-09-01", source: "manuel", parentName: "", parentPhone: "", parentEmail: "", birthdate: null, archivedAt: null, createdAt: "", updatedAt: "" },
      { id: "s2", centreId: "c", name: "Omar Exemple", groupId: "g1", phone: "", enrolledOn: "2026-09-01", source: "manuel", parentName: "", parentPhone: "", parentEmail: "", birthdate: null, archivedAt: null, createdAt: "", updatedAt: "" },
    );
    d.slots.push(
      { id: "sl1", centreId: "c", groupId: "g1", weekday: 0, start: "09:00", end: "11:00" },
      { id: "sl2", centreId: "c", groupId: "g2", weekday: 0, start: "10:00", end: "12:00" },
    );
    for (let i = 0; i < 3; i++) {
      d.attendance.push({ id: `a${i}`, centreId: "c", studentId: "s1", sessionDate: `2026-12-0${i + 1}`, present: false, slotId: null });
    }
    d.payments.push(
      { id: "p1", centreId: "c", studentId: "s1", amount: 500, amountPaid: 0, label: "", dueDate: "2026-12-20", paidOn: null, monthKey: null, deletedAt: null, createdAt: "", updatedAt: "" },
      { id: "p2", centreId: "c", studentId: "s2", amount: 500, amountPaid: 500, label: "", dueDate: "2026-12-01", paidOn: "2026-11-30", monthKey: null, deletedAt: null, createdAt: "", updatedAt: "" },
    );
    return d;
  }

  it("statuts de paiement et dashboard calculés", () => {
    const d = fixture();
    expect(paymentStatus(d.payments[0], today)).toBe("en retard");
    expect(paymentStatus(d.payments[1], today)).toBe("payé");
    const dash = dashboard(d, today);
    expect(dash.nbStudents).toBe(2);
    expect(dash.payments.recoveryRate).toBe(0.5);
    expect(dash.attendanceRate).toBe(0);
  });

  it("alertes : groupe complet, absences répétées, retard, conflits", () => {
    const d = fixture();
    const kinds = alerts(d, today).map((a) => a.kind);
    expect(kinds).toContain("groupe_complet");
    expect(kinds).toContain("absences_répétées");
    expect(kinds).toContain("paiement_en_retard");
    expect(kinds).toContain("remplissage_faible");
    expect(scheduleConflicts(d).length).toBe(2); // enseignant + salle
    expect(canEnrol(d, "g1").ok).toBe(false);
    expect(canEnrol(d, "g2").ok).toBe(true);
  });

  it("recherche sans accents et export CSV", () => {
    const d = fixture();
    expect(searchStudents(d, "sara")).toHaveLength(1);
    expect(searchStudents(d, "", undefined, "A2")).toHaveLength(0);
    expect(studentsCsv(d, today)).toContain("Sara Exemple");
  });
});

describe("Manara — test de niveau phase 1 porté", () => {
  it("banque de 50 questions, sélection déterministe de 8", () => {
    expect(QUESTION_BANK).toHaveLength(50);
    const a = selectQuestions("mathematiques", "college");
    const b = selectQuestions("mathematiques", "college");
    expect(a).toHaveLength(8);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
  });

  it("notation pondérée : tout juste = 100 %, tout faux = 0 %", () => {
    const qs = selectQuestions("anglais", "lycee");
    expect(grade(qs, qs.map((q) => q.answer)).scorePct).toBe(100);
    expect(grade(qs, qs.map(() => null)).scorePct).toBe(0);
    const perfect = grade(qs, qs.map((q) => q.answer));
    expect(perfect.band).toBe("perfectionnement");
  });

  it("recommandation expliquée avec raisons", () => {
    const qs = selectQuestions("francais", "bac");
    const weak = grade(qs, qs.map(() => null));
    const reco = recommend(weak, "francais", "bac", "examen");
    expect(reco.bandLabel).toBe("Fondations à reconstruire");
    expect(reco.sessionsPerWeek).toBe(4); // 3 + 1 (terminale fragile + examen)
    expect(reco.reasons.length).toBeGreaterThan(2);
  });

  it("téléphone marocain normalisé", () => {
    expect(normalizePhone("06 12 34 56 78")).toBe("+212612345678");
    expect(normalizePhone("+212612345678")).toBe("+212612345678");
    expect(normalizePhone("123")).toBeNull();
  });
});

describe("Sawtna — réservation vocale phase 1 portée", () => {
  const monday = new Date("2026-12-21T10:00:00"); // lundi
  it("une phrase remplit plusieurs champs", () => {
    const e = new BookingEngine({ centreName: "Centre Test", today: monday });
    e.start();
    const r = e.handle("je veux un cours d'anglais jeudi à 14h");
    expect(r.booking.course).toBe("anglais");
    expect(r.booking.day).toBe("jeudi");
    expect(r.booking.time).toBe("14:00");
    expect(r.state).toBe("level");
  });

  it("conversation complète jusqu'à confirmation, avec correction", () => {
    const e = new BookingEngine({ centreName: "Centre Test", today: monday });
    e.start();
    e.handle("anglais");
    e.handle("débutant");
    e.handle("jeudi");
    e.handle("14h");
    e.handle("non, plutôt vendredi");
    expect(e.booking.day).toBe("vendredi");
    e.handle("je m'appelle Sara Benali");
    const confirm = e.handle("06 12 34 56 78");
    expect(confirm.state).toBe("confirm");
    const done = e.handle("oui, je confirme");
    expect(done.state).toBe("done");
    expect(done.booking.phone).toBe("0612345678");
  });

  it("créneau réservé refusé avec alternatives, darija comprise", () => {
    const e = new BookingEngine({
      centreName: "Centre Test", today: monday,
      booked: new Set(["jeudi|14:00"]),
    });
    e.start();
    const r = e.handle("bghit cours anglais lkhmis");
    expect(r.booking.day).toBe("jeudi");
    const r2 = e.handle("débutant, jeudi à 14h");
    expect(r2.message).toContain("n'est plus disponible");
    expect(e.booking.time).toBeNull();
  });

  it("extraction heure/téléphone dictés", () => {
    expect(extractTime("a quatorze heures")).toBe("14:00");
    expect(extractTime(normalize("2 heures de l'après-midi"))).toBe("14:00");
    expect(extractPhone("zero six douze trente quatre")).toBeNull(); // dictée partielle refusée
    expect(extractPhone("+212 6 12 34 56 78")).toBe("0612345678");
  });
});

describe("Auth — bcrypt + sessions", () => {
  it("hachage et vérification, jamais le mot de passe en clair", async () => {
    const hash = await hashPassword("motdepasse-test");
    expect(hash).not.toContain("motdepasse-test");
    expect(await verifyPassword("motdepasse-test", hash)).toBe(true);
    expect(await verifyPassword("faux", hash)).toBe(false);
  });

  it("session : jeton valide, expirée refusée, seul le hash est stocké", async () => {
    const repo = new MemoryRepository();
    const centre = await repo.createCentre({
      name: "Centre A", slug: "centre-a", city: "", description: "", isDemo: false,
    });
    const user = await repo.createUser({
      centreId: centre.id, email: "a@example.com", name: "Admin A",
      role: "admin", studentId: null, passwordHash: await hashPassword("motdepasse-test"),
    });
    const token = await createSession(repo, user.id);
    expect((await userFromToken(repo, token))?.id).toBe(user.id);
    expect(await repo.findSession(token)).toBeNull(); // brut jamais stocké
    expect(await repo.findSession(hashToken(token))).not.toBeNull();
    await repo.createSession({
      id: hashToken("expire"), userId: user.id,
      createdAt: new Date(0).toISOString(),
      expiresAt: new Date(1000).toISOString(),
    });
    expect(await userFromToken(repo, "expire")).toBeNull();
    expect(await userFromToken(repo, "inconnu")).toBeNull();
  });
});

describe("Isolation multi-centre — deux centres, aucune fuite", () => {
  async function twoCentres() {
    const repo = new MemoryRepository();
    const a = await repo.createCentre({ name: "Centre A", slug: "a", city: "", description: "", isDemo: false });
    const b = await repo.createCentre({ name: "Centre B", slug: "b", city: "", description: "", isDemo: false });
    const groupA = await repo.createGroup(a.id, {
      name: "Anglais A1", language: "Anglais", level: "A1",
      teacherId: null, room: "", capacity: 10,
    });
    const studentA = await repo.createStudent(a.id, {
      name: "Élève A", groupId: groupA.id, phone: "",
      enrolledOn: "2026-09-01", source: "manuel",
    });
    const leadA = await repo.createLead(a.id, {
      kind: "test", status: "nouveau", studentName: "Lead A", parentName: "",
      phone: "+212600000000", email: "", detail: { scorePct: 50 },
      reference: "TEST-A", convertedStudentId: null,
    });
    return { repo, a, b, groupA, studentA, leadA };
  }

  it("lecture scopée : B ne voit rien de A", async () => {
    const { repo, a, b } = await twoCentres();
    expect((await repo.getCentreData(a.id)).students).toHaveLength(1);
    const dataB = await repo.getCentreData(b.id);
    expect(dataB.students).toHaveLength(0);
    expect(dataB.groups).toHaveLength(0);
    expect(dataB.leads).toHaveLength(0);
  });

  it("suppressions croisées refusées", async () => {
    const { repo, a, b, groupA, studentA } = await twoCentres();
    expect(await repo.deleteStudent(b.id, studentA.id)).toBe(false);
    expect(await repo.deleteGroup(b.id, groupA.id)).toBe(false);
    expect((await repo.getCentreData(a.id)).students).toHaveLength(1);
  });

  it("présence et paiement croisés ignorés/refusés", async () => {
    const { repo, a, b, studentA } = await twoCentres();
    await repo.setAttendance(b.id, [
      { studentId: studentA.id, sessionDate: "2026-12-26", present: false },
    ]);
    expect((await repo.getCentreData(a.id)).attendance).toHaveLength(0);
    const payment = await repo.createPayment(a.id, {
      studentId: studentA.id, amount: 100, label: "", dueDate: "2026-12-01", paidOn: null,
    });
    expect(await repo.markPaymentPaid(b.id, payment.id, "2026-12-26")).toBe(false);
    expect(await repo.markPaymentPaid(a.id, payment.id, "2026-12-26")).toBe(true);
  });

  it("conversion lead : scopée, groupe étranger refusé, double conversion refusée", async () => {
    const { repo, a, b, groupA, leadA } = await twoCentres();
    const groupB = await repo.createGroup(b.id, {
      name: "Français A1", language: "Français", level: "A1",
      teacherId: null, room: "", capacity: 10,
    });
    // B ne peut pas convertir le lead de A ; A ne peut pas inscrire dans un groupe de B.
    expect(await repo.convertLead(b.id, leadA.id, groupB.id)).toBeNull();
    expect(await repo.convertLead(a.id, leadA.id, groupB.id)).toBeNull();
    const student = await repo.convertLead(a.id, leadA.id, groupA.id);
    expect(student?.name).toBe("Lead A");
    expect(student?.source).toBe("test");
    expect(await repo.convertLead(a.id, leadA.id, groupA.id)).toBeNull();
    const dataA = await repo.getCentreData(a.id);
    expect(dataA.leads[0].status).toBe("converti");
    expect(dataA.students).toHaveLength(2);
  });

  it("centre démo fictif isolé et idempotent", async () => {
    const repo = new MemoryRepository();
    const hash = await hashPassword("demo-test");
    const demo1 = await ensureDemoCentre(repo, hash);
    const demo2 = await ensureDemoCentre(repo, hash);
    expect(demo1.id).toBe(demo2.id);
    expect(demo1.isDemo).toBe(true);
    const data = await repo.getCentreData(demo1.id);
    expect(data.students.length).toBe(81); // démo phase 1 : 15+13+12+9+10+11+5+6
    expect(data.groups).toHaveLength(8);
    expect(data.leads).toHaveLength(2);
  });
});

describe("Anti-abus et slug", () => {
  it("rate limit par fenêtre glissante", () => {
    const key = `test-${Date.now()}`;
    expect(rateLimit(key, 2, 60_000, 1000)).toBe(true);
    expect(rateLimit(key, 2, 60_000, 2000)).toBe(true);
    expect(rateLimit(key, 2, 60_000, 3000)).toBe(false);
    expect(rateLimit(key, 2, 60_000, 100_000)).toBe(true); // fenêtre écoulée
  });
  it("slug sans accents", () => {
    expect(slugify("Centre Les Oliviers — Errachidia")).toBe("centre-les-oliviers-errachidia");
  });
});
