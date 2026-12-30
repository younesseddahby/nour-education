/**
 * Centre de démonstration 100 % fictif (repris de la démo Kalima phase 1 :
 * mêmes groupes, enseignants « Exemple », montants d'exemple étiquetés).
 * Idempotent : créé une seule fois par slug, isolé des centres réels.
 *
 * SÉCURITÉ : le seeding ne doit JAMAIS tourner en production par défaut.
 * Il n'est déclenché que par ensureDemo() (db/index.ts), qui exige le
 * mode démo (pas de DATABASE_URL) ou SEED_DEMO=true explicite. Le mot
 * de passe ci-dessous ne sert donc qu'au compte élève fictif de démo.
 */
import { isUniqueViolation, type Repository } from "./repository";

export const DEMO_SLUG = "centre-kalima-demo";
export const DEMO_ADMIN_EMAIL = "demo@plateforme-education.local";
export const DEMO_STUDENT_EMAIL = "eleve@plateforme-education.local";
/**
 * Mot de passe du compte élève FICTIF de démonstration (affiché dans la
 * démo). Ne jamais l'utiliser hors mode démo / SEED_DEMO=true.
 */
export const DEMO_STUDENT_PASSWORD = "demo-eleve-2026";

const FIRST_NAMES = [
  "Sara", "Yassine", "Nour", "Omar", "Lina", "Adam", "Meryem", "Sofia",
  "Karim", "Aya", "Mehdi", "Inès", "Rayan", "Salma", "Hamza", "Léa",
  "Anas", "Chaïma", "Ilyas", "Nadia", "Sami", "Rania", "Tariq", "Hiba",
  "Bilal", "Dounia", "Farid", "Ghita", "Hicham", "Imane", "Jad", "Kenza",
  "Loubna", "Marwane", "Nisrine", "Othmane", "Reda", "Sanaa", "Walid",
  "Yasmine", "Zineb", "Amine", "Basma", "Driss", "Elisa", "Fouad",
  "Hajar", "Ismail", "Jihane", "Khalid", "Lamia", "Mouad", "Nawal",
  "Rim", "Soukaina", "Taha", "Wafaa", "Younes", "Zahra", "Adil",
  "Bouchra", "Chadi", "Dalal", "El Mehdi", "Fatima", "Ghali", "Hanane",
  "Ibrahim", "Jana", "Kawtar", "Layla", "Maha", "Nabil", "Ouassima",
  "Rachid", "Siham", "Tarik", "Wiam", "Yassir", "Zakia", "Aicha",
  "Badr", "Célia", "Dina",
];

const TEACHERS: [string, string[]][] = [
  ["Mme Nadia Exemple", ["Anglais"]],
  ["M. Karim Exemple", ["Anglais"]],
  ["Mme Sofia Exemple", ["Anglais"]],
  ["Mme Claire Exemple", ["Français"]],
  ["M. Diego Exemple", ["Espagnol"]],
  ["Mme Emma Exemple", ["Anglais"]],
];

// nom, langue, niveau, enseignant(index), salle, capacité, inscrits démo
const GROUPS: [string, string, string, number, string, number, number][] = [
  ["Anglais A1 · Matin", "Anglais", "A1", 0, "Salle Atlas", 16, 15],
  ["Anglais A2 · Soir", "Anglais", "A2", 1, "Salle Atlas", 16, 13],
  ["Anglais B1 · Après-midi", "Anglais", "B1", 0, "Salle Zellige", 14, 12],
  ["Anglais B2 · Soir", "Anglais", "B2", 2, "Salle Zellige", 12, 9],
  ["Français A2 · Matin", "Français", "A2", 3, "Salle Olivier", 14, 10],
  ["Français B1 · Soir", "Français", "B1", 3, "Salle Olivier", 12, 11],
  ["Espagnol A1 · Samedi", "Espagnol", "A1", 4, "Salle Safran", 12, 5],
  ["Anglais C1 · Conversation", "Anglais", "C1", 5, "Salle Safran", 10, 6],
];

const SLOTS: [number, number, string, string][] = [
  [0, 0, "09:00", "11:00"], [0, 2, "09:00", "11:00"],
  [1, 0, "18:30", "20:30"], [1, 3, "18:30", "20:30"],
  [2, 1, "14:00", "16:00"], [2, 3, "14:00", "16:00"],
  [3, 1, "18:30", "20:30"], [3, 4, "18:30", "20:30"],
  [4, 1, "09:00", "11:00"], [4, 4, "09:00", "11:00"],
  [5, 2, "18:30", "20:30"], [5, 4, "18:30", "20:30"],
  [6, 5, "10:00", "12:00"],
  [7, 5, "14:00", "16:00"],
];

function isoPlus(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Prochaine date tombant le jour de semaine donné (lundi = 0). */
function nextWeekdayIso(weekday: number): string {
  const current = (new Date().getUTCDay() + 6) % 7;
  return isoPlus((weekday - current + 7) % 7 || 7);
}

/**
 * Crée (si absent) le centre démo + son admin démo. Retourne le centre.
 * Idempotent et tolérant aux courses : deux processus qui seedent en
 * même temps ne produisent ni doublon ni 500 — le perdant relit le
 * centre créé par l'autre.
 */
export async function ensureDemoCentre(repo: Repository, demoPasswordHash: string) {
  const existing = await repo.findCentreBySlug(DEMO_SLUG);
  if (existing) {
    // Centre déjà là : seedé (ou en cours par un autre processus).
    return existing;
  }

  let centre;
  try {
    centre = await repo.createCentre({
      name: "Centre Kalima (fictif)",
      slug: DEMO_SLUG,
      city: "Ville fictive",
      description:
        "Centre de démonstration : toutes les personnes, groupes et montants sont fictifs. Testez le test de niveau, la réservation vocale et le back-office sans inscription.",
      isDemo: true,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      const raced = await repo.findCentreBySlug(DEMO_SLUG);
      if (raced) return raced;
    }
    throw err;
  }
  try {
    await repo.createUser({
      centreId: centre.id, email: DEMO_ADMIN_EMAIL, name: "Admin Démo (fictif)",
      role: "admin", studentId: null, passwordHash: demoPasswordHash,
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err; // admin déjà créé par une course
  }

  const teacherIds: string[] = [];
  for (const [name, languages] of TEACHERS) {
    const t = await repo.createTeacher(centre.id, { name, languages, email: "" });
    teacherIds.push(t.id);
  }
  const groupIds: string[] = [];
  for (const [name, language, level, tIdx, room, capacity] of GROUPS) {
    const g = await repo.createGroup(centre.id, {
      name, language, level, teacherId: teacherIds[tIdx], room, capacity,
    });
    groupIds.push(g.id);
  }
  for (const [gIdx, weekday, start, end] of SLOTS) {
    await repo.createSlot(centre.id, { groupId: groupIds[gIdx], weekday, start, end });
  }

  let index = 0;
  for (let gi = 0; gi < GROUPS.length; gi++) {
    const enrolled = GROUPS[gi][6];
    for (let k = 0; k < enrolled; k++) {
      index++;
      const student = await repo.createStudent(centre.id, {
        name: `${FIRST_NAMES[(index - 1) % FIRST_NAMES.length]} Exemple`,
        groupId: groupIds[gi], phone: "", enrolledOn: isoPlus(-45), source: "demo",
      });
      // 8 séances passées ; absences déterministes (comme phase 1).
      const entries = [];
      for (let session = 0; session < 8; session++) {
        let present = true;
        if (index % 11 === 0) present = session >= 3; // 3 absences → alerte
        else if (index % 5 === 0) present = session !== 6;
        entries.push({
          studentId: student.id,
          sessionDate: isoPlus(-7 * (8 - session)),
          present,
        });
      }
      await repo.setAttendance(centre.id, entries);
      // Montant d'exemple fictif (saisi par l'utilisateur dans l'app réelle).
      const amount = 500 + (index % 4) * 100;
      if (index % 9 === 0) {
        await repo.createPayment(centre.id, { studentId: student.id, amount,
          label: "Mensualité (exemple fictif)", dueDate: isoPlus(-(5 + (index % 10))), paidOn: null });
      } else if (index % 7 === 0) {
        await repo.createPayment(centre.id, { studentId: student.id, amount,
          label: "Mensualité (exemple fictif)", dueDate: isoPlus(2 + (index % 5)), paidOn: null });
      } else if (index % 13 === 0) {
        await repo.createPayment(centre.id, { studentId: student.id, amount,
          label: "Mensualité (exemple fictif)", dueDate: isoPlus(20), paidOn: null });
      } else {
        await repo.createPayment(centre.id, { studentId: student.id, amount,
          label: "Mensualité (exemple fictif)", dueDate: isoPlus(-10), paidOn: isoPlus(-12) });
      }
    }
  }

  // Deux demandes fictives pour montrer la boucle vitrine → back-office.
  await repo.createLead(centre.id, {
    kind: "test", status: "nouveau",
    studentName: "Élève Test Exemple", parentName: "Parent Exemple",
    phone: "+212600000000", email: "",
    detail: { subject: "Mathématiques", level: "Collège", goal: "Rattraper un retard",
      scorePct: 52.5, bandLabel: "Consolidation", sessionsPerWeek: 2, cycleWeeks: 8,
      note: "Demande fictive de démonstration" },
    reference: "TEST-DEMO01", convertedStudentId: null,
  });
  await repo.createLead(centre.id, {
    kind: "reservation", status: "nouveau",
    studentName: "Visiteur Exemple", parentName: "",
    phone: "0600000000", email: "",
    detail: { course: "Anglais", level: "Débutant (A1)", day: "jeudi",
      dayDate: nextWeekdayIso(3), time: "14:00",
      note: "Demande fictive de démonstration" },
    reference: "RES-DEMO01", convertedStudentId: null,
  });

  return centre;
}

/**
 * Compte élève fictif de démonstration, lié au premier élève démo.
 * Idempotent et compatible avec une base où le centre démo existe
 * déjà (production) : créé seulement s'il est absent.
 */
export async function ensureDemoStudentAccount(
  repo: Repository, demoStudentPasswordHash: string,
) {
  if (await repo.findUserByEmail(DEMO_STUDENT_EMAIL)) return;
  const centre = await repo.findCentreBySlug(DEMO_SLUG);
  if (!centre) return;
  const data = await repo.getCentreData(centre.id);
  const student = data.students[0];
  if (!student) return;
  try {
    await repo.createUser({
      centreId: centre.id, email: DEMO_STUDENT_EMAIL,
      name: student.name, role: "eleve", studentId: student.id,
      passwordHash: demoStudentPasswordHash,
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err; // course : déjà créé
  }
}
