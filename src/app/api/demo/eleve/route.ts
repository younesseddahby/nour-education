import { NextResponse } from "next/server";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { DEMO_STUDENT_EMAIL } from "@/lib/db/seed-demo";

/**
 * « Essayer l'espace élève (démo) » : session sur le compte élève
 * fictif du centre de démonstration, sans inscription. Ne donne
 * accès qu'aux données fictives de cet élève démo.
 */
export async function POST() {
  await ensureDemo();
  const repo = getRepo();
  const demoStudent = await repo.findUserByEmail(DEMO_STUDENT_EMAIL);
  if (!demoStudent || demoStudent.role !== "eleve") {
    return NextResponse.json({ error: "Démo élève indisponible." }, { status: 503 });
  }
  const token = await createSession(repo, demoStudent.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
