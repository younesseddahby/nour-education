import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  checkLoginThrottle, createSession, hashToken, loginFailureCount,
  loginThrottleKey, recordLoginFailure, recordLoginSuccess,
  SESSION_COOKIE, sessionCookieOptions, verifyPasswordOrDummy,
} from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { clientIp, clientKey, rateLimit } from "@/lib/services";

const schema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "login"), 30, 10 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "E-mail ou mot de passe invalide." }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase();
  const throttleKey = loginThrottleKey(email, clientIp(req));
  const throttle = checkLoginThrottle(throttleKey);
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives pour ce compte. Réessayez dans quelques minutes." },
      {
        status: 429,
        headers: { "retry-after": String(Math.ceil(throttle.retryAfterMs / 1000)) },
      });
  }
  const repo = getRepo();
  const user = await repo.findUserByEmail(email);
  // Comparaison bcrypt même si l'e-mail est inconnu (pas d'oracle temporel).
  const ok = await verifyPasswordOrDummy(
    parsed.data.password, user?.passwordHash);
  if (!user || !ok) {
    recordLoginFailure(throttleKey);
    // Délai progressif léger en plus du verrouillage exponentiel.
    const delay = Math.min(loginFailureCount(throttleKey), 4) * 200;
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));
    return NextResponse.json(
      { error: "E-mail ou mot de passe incorrect." }, { status: 401 });
  }
  recordLoginSuccess(throttleKey);
  // Rotation de session : l'ancien cookie éventuel est invalidé.
  const oldToken = (await cookies()).get(SESSION_COOKIE)?.value;
  if (oldToken) await repo.deleteSession(hashToken(oldToken));
  const token = await createSession(repo, user.id);
  const res = NextResponse.json({
    ok: true,
    redirectTo: user.role === "eleve" ? "/espace-eleve" : "/app",
  });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
