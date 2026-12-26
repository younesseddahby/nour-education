import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, SESSION_COOKIE, sessionCookieOptions, verifyPassword } from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { clientKey, rateLimit } from "@/lib/services";

const schema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(72),
});

export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "login"), 10, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "E-mail ou mot de passe invalide." }, { status: 400 });
  }
  const repo = getRepo();
  const user = await repo.findUserByEmail(parsed.data.email.toLowerCase());
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json(
      { error: "E-mail ou mot de passe incorrect." }, { status: 401 });
  }
  const token = await createSession(repo, user.id);
  const res = NextResponse.json({
    ok: true,
    redirectTo: user.role === "eleve" ? "/espace-eleve" : "/app",
  });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
