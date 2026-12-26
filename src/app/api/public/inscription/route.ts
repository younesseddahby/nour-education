import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemo, getRepo } from "@/lib/db";
import { normalizePhone } from "@/lib/domain/manara";
import { makeReference } from "@/lib/domain/sawtna";
import {
  clientKey, createInscriptionLead, INSCRIPTION_LANGUAGES,
  INSCRIPTION_LEVELS, rateLimit,
} from "@/lib/services";

const schema = z.object({
  slug: z.string().min(1).max(60),
  studentName: z.string().trim().min(2).max(80),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  age: z.number().int().min(3).max(99).nullable().default(null),
  parentName: z.string().trim().max(80).default(""),
  phone: z.string().trim().min(6).max(24),
  email: z.string().trim().email().max(120).or(z.literal("")).default(""),
  language: z.enum(INSCRIPTION_LANGUAGES),
  level: z.enum(INSCRIPTION_LEVELS),
  note: z.string().trim().max(500).default(""),
  consent: z.literal(true),
  website: z.string().max(0).default(""), // honeypot anti-robot
}).refine((d) => d.birthDate !== null || d.age !== null, {
  message: "Date de naissance ou âge requis.",
});

/**
 * Demande d'inscription publique (sans compte) : même niveau de
 * protection que la réservation (rate-limit, honeypot, consentement,
 * validation serveur complète). Arrive dans Demandes, kind inscription.
 */
export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "public-inscription"), 8, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de demandes. Réessayez dans quelques minutes." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Demande incomplète : vérifiez les champs et le consentement." },
      { status: 400 });
  }
  const d = parsed.data;
  if (d.birthDate && new Date(d.birthDate).getTime() > Date.now()) {
    return NextResponse.json(
      { error: "Date de naissance invalide." }, { status: 400 });
  }
  const phone = normalizePhone(d.phone);
  if (!phone) {
    return NextResponse.json(
      { error: "Numéro marocain invalide (ex. 06 12 34 56 78)." }, { status: 400 });
  }
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(d.slug);
  if (!centre) return NextResponse.json({ error: "Centre introuvable." }, { status: 404 });

  const reference = makeReference("INS",
    `${centre.id}|${d.studentName}|${phone}|${Date.now()}`);
  await createInscriptionLead(repo, centre.id, {
    studentName: d.studentName, birthDate: d.birthDate, age: d.age,
    parentName: d.parentName, phone, email: d.email.toLowerCase(),
    language: d.language, level: d.level, note: d.note,
  }, reference);
  return NextResponse.json({ reference });
}
