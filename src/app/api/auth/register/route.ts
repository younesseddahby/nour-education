import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { clientKey, rateLimit, registerCentre } from "@/lib/services";

const schema = z.object({
  centreName: z.string().trim().min(2).max(80),
  city: z.string().trim().max(60).default(""),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(200),
});

/**
 * Inscription d'un centre.
 * - Succès : 200 { ok, slug, redirectTo: "/app", recoveryCodes } +
 *   cookie de session. recoveryCodes est à montrer UNE seule fois.
 * - E-mail déjà pris : 200 générique { ok, message } SANS session et
 *   sans rien créer (pas d'oracle exploitable, l'UI affiche le message
 *   et un lien de connexion).
 */
export async function POST(req: Request) {
  await ensureDemo();
  if (!rateLimit(clientKey(req, "register"), 5, 60 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans une heure." },
      { status: 429 });
  }
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vérifiez les champs : mot de passe de 8 caractères minimum." },
      { status: 400 },
    );
  }
  const result = await registerCentre(getRepo(), parsed.data);
  if (result.status === "email_taken") {
    return NextResponse.json({
      ok: true,
      message: "Si cet e-mail est libre, votre centre est créé. Connectez-vous.",
    });
  }
  const token = await createSession(getRepo(), result.user.id);
  const res = NextResponse.json({
    ok: true,
    slug: result.centre.slug,
    redirectTo: "/app",
    recoveryCodes: result.recoveryCodes,
  });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
