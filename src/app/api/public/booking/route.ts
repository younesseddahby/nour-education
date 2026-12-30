import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemo, getRepo } from "@/lib/db";
import { BookingConflictError } from "@/lib/db/repository";
import { normalizePhone } from "@/lib/domain/manara";
import {
  ALL_SLOTS, BOOKING_LEVELS, COURSES, DAYS, DEMO_FULL_SLOTS, makeReference,
} from "@/lib/domain/sawtna";
import {
  bookedSlots, clientKey, rateLimit, validateBookingDate,
} from "@/lib/services";

const schema = z.object({
  slug: z.string().min(1).max(60),
  course: z.string(),
  level: z.string(),
  day: z.string(),
  dayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  time: z.string(),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(24),
  consent: z.literal(true),
  website: z.string().max(0).default(""), // honeypot anti-robot
});

/**
 * Réservation vocale/écrite publique (sans compte) : validation serveur
 * complète (cours, jour, date future cohérente avec le jour, créneau
 * encore libre à CETTE date), puis demande visible dans le back-office.
 * Le double-booking est aussi bloqué en base (index unique partiel sur
 * centre + date + heure) : une course perdue répond 409, jamais 500.
 */
export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "public-booking"), 8, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de demandes. Réessayez dans quelques minutes." }, { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Réservation incomplète : consentement requis." }, { status: 400 });
  }
  const d = parsed.data;
  if (!(d.course in COURSES) || !(d.level in BOOKING_LEVELS) ||
      !(d.day in DAYS) || !ALL_SLOTS.includes(d.time)) {
    return NextResponse.json({ error: "Cours, niveau, jour ou heure invalide." }, { status: 400 });
  }
  const dateCheck = validateBookingDate(d.day, d.dayDate);
  if (!dateCheck.ok) {
    return NextResponse.json({ error: dateCheck.error }, { status: 400 });
  }
  const dayDate = dateCheck.dayDate;
  const phone = normalizePhone(d.phone);
  if (!phone) {
    return NextResponse.json(
      { error: "Numéro marocain invalide (ex. 06 12 34 56 78)." }, { status: 400 });
  }
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(d.slug);
  if (!centre) return NextResponse.json({ error: "Centre introuvable." }, { status: 404 });

  const booked = await bookedSlots(repo, centre.id);
  const full = centre.isDemo ? DEMO_FULL_SLOTS : new Set<string>();
  if (booked.has(`${dayDate}|${d.time}`) || booked.has(`${d.day}|${d.time}`) ||
      full.has(`${d.day}|${d.time}`)) {
    return NextResponse.json(
      { error: "Ce créneau vient d'être réservé. Choisissez une autre heure." },
      { status: 409 });
  }

  const reference = makeReference("RES",
    `${centre.id}|${d.course}|${dayDate}|${d.time}|${d.name}|${phone}`);
  try {
    await repo.createLead(centre.id, {
      kind: "reservation", status: "nouveau",
      studentName: d.name, parentName: "", phone, email: "",
      detail: {
        course: COURSES[d.course][0], courseKey: d.course,
        level: BOOKING_LEVELS[d.level][0], levelKey: d.level,
        day: d.day, dayDate, time: d.time,
      },
      reference, convertedStudentId: null,
    });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      return NextResponse.json(
        { error: "Ce créneau vient d'être réservé. Choisissez une autre heure." },
        { status: 409 });
    }
    throw err;
  }
  return NextResponse.json({ reference, dayDate });
}
