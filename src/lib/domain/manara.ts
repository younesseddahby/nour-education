/**
 * Moteur Manara (phase 1) porté en TypeScript : sélection déterministe du
 * test de niveau (8 questions, banque de 50), notation pondérée par la
 * difficulté, recommandation expliquée règle par règle, validation du
 * formulaire (téléphone marocain normalisé). Mêmes constantes que le
 * moteur Python vérifié en phase 1 (21 tests).
 */
import bankJson from "./questions.json";

export interface Question {
  id: string;
  subject: string;
  skill: string;
  difficulty: number;
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
}

export const QUESTION_BANK: Question[] = (bankJson as { questions: Question[] }).questions;

export const SUBJECTS: Record<string, string> = {
  mathematiques: "Mathématiques",
  francais: "Français",
  "physique-chimie": "Physique-Chimie",
  anglais: "Anglais",
};
export const SCHOOL_LEVELS: Record<string, string> = {
  primaire: "Primaire",
  college: "Collège",
  lycee: "Lycée",
  bac: "Baccalauréat (terminale)",
};
export const GOALS: Record<string, string> = {
  rattrapage: "Rattraper un retard",
  examen: "Préparer un examen / le bac",
  confiance: "Reprendre confiance et régularité",
  excellence: "Viser l'excellence",
};
const TARGET_DIFFICULTY: Record<string, number> = {
  primaire: 1.0, college: 2.0, lycee: 2.5, bac: 3.0,
};
export const TEST_LENGTH = 8;

const BANDS: [number, string, string][] = [
  [85, "perfectionnement", "Perfectionnement"],
  [65, "renforcement", "Renforcement ciblé"],
  [40, "consolidation", "Consolidation"],
  [0, "fondations", "Fondations à reconstruire"],
];
const PROGRAMS: Record<string, [number, number, string]> = {
  fondations: [3, 12, "Individuel ou très petit groupe (3 élèves max)"],
  consolidation: [2, 8, "Petit groupe (6 élèves max)"],
  renforcement: [2, 6, "Petit groupe (6 élèves max)"],
  perfectionnement: [1, 4, "Atelier avancé / entraînement intensif"],
};
const SKILL_ACTIONS: Record<string, string> = {
  "Calcul mental": "Automatismes quotidiens de 10 minutes (tables, calculs posés, estimation).",
  "Fractions et proportionnalité": "Manipulation visuelle des fractions, puis problèmes de proportionnalité du quotidien.",
  "Géométrie": "Revoir formules d'aire/périmètre avec figures annotées et démonstrations guidées.",
  "Algèbre": "Résolution d'équations pas à pas, vérification systématique par substitution.",
  "Analyse et fonctions": "Lecture graphique, dérivées usuelles et suites : fiches méthode + exercices types bac.",
  "Probabilités": "Arbres de probabilité et vocabulaire (événement, univers) avant les calculs.",
  "Orthographe": "Dictées courtes ciblées et règles d'accord travaillées une par une.",
  "Grammaire": "Analyse de phrases : nature et fonction des mots, avec exemples du cours.",
  "Conjugaison": "Tableaux de conjugaison actifs : un temps par semaine, réinvesti en rédaction.",
  "Vocabulaire": "Carnet de mots personnel et réemploi en phrases, pas de listes à mémoriser seules.",
  "Argumentation": "Plan thèse / arguments / exemples sur sujets d'actualité adaptés à l'âge.",
  "Mesures et unités": "Conversions et ordres de grandeur, toujours avec l'unité écrite dans le calcul.",
  "Chimie": "Symboles, formules et équations-bilan avant les calculs de quantité de matière.",
  "Électricité": "Schémas de circuits et loi d'Ohm appliquée à des montages concrets.",
  "Mécanique": "Vitesse, forces, énergie : schématiser la situation avant toute formule.",
  "Temps verbaux": "Frise des temps et entraînement oral/écrit sur les marqueurs (yesterday, since, if…).",
};
const DEFAULT_ACTION = "Reprise guidée des notions du cours, exercices progressifs et bilan hebdomadaire.";

export function selectQuestions(
  subject: string, level: string, n: number = TEST_LENGTH,
  bank: Question[] = QUESTION_BANK,
): Question[] {
  if (!(subject in SUBJECTS)) throw new Error(`Matière inconnue : ${subject}`);
  if (!(level in SCHOOL_LEVELS)) throw new Error(`Niveau inconnu : ${level}`);
  const pool = bank.filter((q) => q.subject === subject);
  if (pool.length < n) throw new Error(`Banque insuffisante pour ${subject}`);
  const target = TARGET_DIFFICULTY[level];
  const chosen: Question[] = [];
  const covered = new Set<string>();
  const remaining = [...pool];
  while (chosen.length < n) {
    const cost = (q: Question) =>
      Math.abs(q.difficulty - target) + (covered.has(q.skill) ? 0.6 : 0);
    remaining.sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id));
    const best = remaining.shift()!;
    chosen.push(best);
    covered.add(best.skill);
  }
  return chosen.sort((a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id));
}

export interface Correction {
  id: string; skill: string; difficulty: number; question: string;
  choices: string[]; given: number | null; answer: number;
  correct: boolean; explanation: string;
}
export interface GradeResult {
  scorePct: number; earnedWeight: number; totalWeight: number;
  correctCount: number; questionCount: number;
  band: string; bandLabel: string;
  skills: { skill: string; masteryPct: number; correct: number; count: number }[];
  corrections: Correction[];
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function bandFor(scorePct: number): [string, string] {
  for (const [threshold, key, label] of BANDS) {
    if (scorePct >= threshold) return [key, label];
  }
  return [BANDS[3][1], BANDS[3][2]];
}

export function grade(questions: Question[], answers: (number | null)[]): GradeResult {
  if (answers.length !== questions.length) {
    throw new Error("Il faut une réponse (ou null) par question.");
  }
  const totalWeight = questions.reduce((n, q) => n + q.difficulty, 0);
  let earned = 0;
  const skills = new Map<string, { earned: number; total: number; correct: number; count: number }>();
  const corrections: Correction[] = questions.map((q, i) => {
    const given = answers[i];
    const correct = given !== null && given === q.answer;
    if (correct) earned += q.difficulty;
    const s = skills.get(q.skill) ?? { earned: 0, total: 0, correct: 0, count: 0 };
    s.total += q.difficulty; s.count++;
    if (correct) { s.earned += q.difficulty; s.correct++; }
    skills.set(q.skill, s);
    return { id: q.id, skill: q.skill, difficulty: q.difficulty, question: q.question,
      choices: q.choices, given, answer: q.answer, correct, explanation: q.explanation };
  });
  const scorePct = totalWeight ? round1((100 * earned) / totalWeight) : 0;
  const [band, bandLabel] = bandFor(scorePct);
  return {
    scorePct, earnedWeight: earned, totalWeight,
    correctCount: corrections.filter((c) => c.correct).length,
    questionCount: questions.length, band, bandLabel,
    skills: [...skills.entries()]
      .map(([skill, s]) => ({ skill, masteryPct: round1((100 * s.earned) / s.total),
        correct: s.correct, count: s.count, ratio: s.earned / s.total }))
      .sort((a, b) => a.ratio - b.ratio)
      .map(({ ratio: _ratio, ...rest }) => rest),
    corrections,
  };
}

export interface Recommendation {
  subject: string; level: string; goal: string; bandLabel: string;
  scorePct: number; sessionsPerWeek: number; cycleWeeks: number;
  totalSessions: number; format: string;
  priorities: { skill: string; masteryPct: number; action: string }[];
  extras: string[]; reasons: string[]; confidence: string; nextStep: string;
}

export function recommend(
  result: GradeResult, subject: string, level: string, goal: string,
): Recommendation {
  if (!(goal in GOALS)) throw new Error(`Objectif inconnu : ${goal}`);
  const band = result.band;
  const [sessions0, weeks, format] = PROGRAMS[band];
  let sessions = sessions0;
  const reasons = [
    `Score pondéré de ${result.scorePct} % → bande « ${result.bandLabel} » : rythme de base ${sessions} séance(s)/semaine pendant ${weeks} semaines, format ${format.toLowerCase()}.`,
  ];
  const extras: string[] = [];
  if (goal === "examen") {
    extras.push("Simulations d'examen chronométrées toutes les 2 semaines, corrigées en séance.");
    reasons.push("Objectif « préparer un examen » : ajout de simulations chronométrées.");
    if (level === "bac" && (band === "fondations" || band === "consolidation")) {
      sessions = Math.min(sessions + 1, 4);
      reasons.push("Terminale + bande fragile : rythme renforcé d'une séance hebdomadaire pour sécuriser le bac sans attendre.");
    }
  } else if (goal === "rattrapage" && band === "perfectionnement") {
    reasons.push("Objectif « rattrapage » mais score élevé : le retard semble déjà comblé, on bascule sur un cycle court de vérification plutôt qu'un long programme.");
  } else if (goal === "excellence") {
    if (band === "renforcement" || band === "perfectionnement") {
      extras.push("Problèmes ouverts et sujets de concours/olympiades adaptés au niveau.");
      reasons.push("Objectif « excellence » avec de bonnes bases : ajout de problèmes ouverts.");
    } else {
      reasons.push("Objectif « excellence » : on consolide d'abord les fondations, l'approfondissement viendra au cycle suivant.");
    }
  } else if (goal === "confiance") {
    extras.push("Objectifs hebdomadaires courts et visibles, bilan positif envoyé aux parents.");
    reasons.push("Objectif « confiance » : jalons courts et retour régulier aux parents.");
  }
  const weak = result.skills.filter((s) => s.masteryPct < 65).slice(0, 2);
  const priorities = weak.map((s) => ({
    skill: s.skill, masteryPct: s.masteryPct,
    action: SKILL_ACTIONS[s.skill] ?? DEFAULT_ACTION,
  }));
  for (const s of weak) {
    reasons.push(`Compétence « ${s.skill} » à ${s.masteryPct} % de maîtrise : priorité du programme.`);
  }
  if (priorities.length === 0) {
    reasons.push("Aucune compétence sous 65 % : le programme vise la régularité et l'approfondissement.");
    const strongest = result.skills[result.skills.length - 1];
    if (strongest) {
      priorities.push({ skill: strongest.skill, masteryPct: strongest.masteryPct,
        action: "Entretenir le point fort par des exercices d'approfondissement." });
    }
  }
  const confidence = result.questionCount >= 8 ? "moyenne" : "faible";
  reasons.push(
    `Estimation issue d'un test de ${result.questionCount} questions : confiance ${confidence}. La séance d'essai gratuite sert à confirmer ce diagnostic avec un enseignant.`,
  );
  return {
    subject: SUBJECTS[subject], level: SCHOOL_LEVELS[level], goal: GOALS[goal],
    bandLabel: result.bandLabel, scorePct: result.scorePct,
    sessionsPerWeek: sessions, cycleWeeks: weeks, totalSessions: sessions * weeks,
    format, priorities, extras, reasons, confidence,
    nextStep: "Réserver la séance d'essai gratuite pour valider ce programme avec un enseignant.",
  };
}

/** Normalise un numéro marocain en +212XXXXXXXXX, ou null si invalide. */
export function normalizePhone(raw: string): string | null {
  const cleaned = (raw ?? "").trim().replace(/[\s.\-()]/g, "");
  const m = cleaned.match(/^(?:\+212|00212|0)([5-7]\d{8})$/);
  return m ? `+212${m[1]}` : null;
}

export const TRIAL_SLOTS = [
  "Mercredi après-midi", "Samedi matin", "Samedi après-midi",
  "Dimanche matin", "En semaine après 17h",
];
