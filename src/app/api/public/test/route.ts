import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemo, getRepo } from "@/lib/db";
import {
  GOALS, grade, normalizePhone, recommend, SCHOOL_LEVELS, selectQuestions, SUBJECTS,
} from "@/lib/domain/manara";
import { makeReference } from "@/lib/domain/sawtna";
import { clientKey, rateLimit } from "@/lib/services";

const schema = z.object({
  slug: z.string().min(1).max(60),
  subject: z.string(),
  level: z.string(),
  goal: z.string(),
  answers: z.array(z.number().int().min(0).max(9).nullable()).length(8),
  parentName: z.string().trim().min(2).max(80),
  studentName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(24),
  email: z.string().trim().email().max(120).or(z.literal("")).default(""),
  consent: z.literal(true),
  website: z.string().max(0).default(""), // honeypot anti-robot
});

/**
 * Test de niveau public (sans compte) : le serveur re-sélectionne les
 * questions et re-note — le score envoyé par le navigateur n'est jamais
 * cru. Crée un lead qualifié visible dans le back-office du centre.
 */
export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "public-test"), 8, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de demandes. Réessayez dans quelques minutes." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Formulaire incomplet : nom, téléphone et consentement sont requis." },
      { status: 400 });
  }
  const d = parsed.data;
  if (!(d.subject in SUBJECTS) || !(d.level in SCHOOL_LEVELS) || !(d.goal in GOALS)) {
    return NextResponse.json({ error: "Matière, niveau ou objectif inconnu." }, { status: 400 });
  }
  const phone = normalizePhone(d.phone);
  if (!phone) {
    return NextResponse.json(
      { error: "Numéro marocain invalide (ex. 06 12 34 56 78)." }, { status: 400 });
  }
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(d.slug);
  if (!centre) return NextResponse.json({ error: "Centre introuvable." }, { status: 404 });

  const questions = selectQuestions(d.subject, d.level);
  const result = grade(questions, d.answers);
  const reco = recommend(result, d.subject, d.level, d.goal);
  const reference = makeReference("TEST",
    `${centre.id}|${d.studentName}|${phone}|${Date.now()}`);

  await repo.createLead(centre.id, {
    kind: "test", status: "nouveau",
    studentName: d.studentName, parentName: d.parentName,
    phone, email: d.email,
    detail: {
      subject: reco.subject, level: reco.level, goal: reco.goal,
      scorePct: result.scorePct, bandLabel: result.bandLabel,
      correctCount: result.correctCount, questionCount: result.questionCount,
      sessionsPerWeek: reco.sessionsPerWeek, cycleWeeks: reco.cycleWeeks,
      format: reco.format,
      priorities: reco.priorities, reasons: reco.reasons,
      skills: result.skills,
    },
    reference, convertedStudentId: null,
  });

  return NextResponse.json({ reference, result, reco });
}
