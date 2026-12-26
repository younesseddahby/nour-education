import { NextResponse } from "next/server";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { DEMO_ADMIN_EMAIL } from "@/lib/db/seed-demo";

/**
 * « Essayer la démo » : session sur le centre fictif isolé, sans inscription.
 * Les données démo ne sont jamais mélangées à celles des centres réels.
 */
export async function POST() {
  await ensureDemo();
  const repo = getRepo();
  const demoUser = await repo.findUserByEmail(DEMO_ADMIN_EMAIL);
  if (!demoUser) {
    return NextResponse.json({ error: "Démo indisponible." }, { status: 503 });
  }
  const token = await createSession(repo, demoUser.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
