import { NextResponse } from "next/server";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import {
  attendanceCsv, paymentsCsv, studentsCsv,
} from "@/lib/domain/kalima";
import { currentUser } from "@/lib/session";

const KINDS = {
  students: { filename: "eleves.csv" },
  payments: { filename: "paiements.csv" },
  attendance: { filename: "presence.csv" },
} as const;

type Kind = keyof typeof KINDS;

/**
 * Export CSV admin uniquement : GET /api/export/students|payments|attendance.
 * Enseignant, élève ou visiteur → 403 (les paiements et les coordonnées
 * des familles ne sortent jamais hors du compte admin du centre).
 */
export async function GET(
  _req: Request, { params }: { params: Promise<{ kind: string }> },
) {
  const { kind } = await params;
  if (!(kind in KINDS)) {
    return NextResponse.json({ error: "Export inconnu." }, { status: 404 });
  }
  const user = await currentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Accès réservé à l'admin du centre." },
      { status: 403 });
  }
  const data = await getRepo().getCentreData(user.centreId);
  const today = todayIso();
  const csv = kind === "students"
    ? studentsCsv(data, today)
    : kind === "payments"
      ? paymentsCsv(data, today)
      : attendanceCsv(data);
  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition":
        `attachment; filename="${KINDS[kind as Kind].filename}"`,
      "cache-control": "no-store",
    },
  });
}
