import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemo, getRepo } from "@/lib/db";
import { resetPasswordWithRecoveryCode } from "@/lib/recovery";
import { clientIp, rateLimit } from "@/lib/services";

const schema = z.object({
  email: z.string().trim().email().max(120),
  code: z.string().trim().min(8).max(40),
  newPassword: z.string().min(8).max(200),
});

/**
 * Réinitialisation par code de récupération (admin/enseignant).
 * POST { email, code, newPassword } → 200 { ok: true }.
 * Tout échec d'identification répond le même 400 générique (aucun
 * oracle : e-mail inconnu, code faux ou déjà utilisé indiscernables).
 * Le code est consommé et toutes les sessions sont coupées.
 */
export async function POST(req: Request) {
  await ensureDemo();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Code ou e-mail invalide, ou mot de passe trop court (8 caractères minimum)." },
      { status: 400 });
  }
  const { email, code, newPassword } = parsed.data;
  const key = `reset:${clientIp(req)}:${email.toLowerCase()}`;
  if (!rateLimit(key, 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429 });
  }
  const result = await resetPasswordWithRecoveryCode(
    getRepo(), email, code, newPassword);
  if (!result.ok) {
    return NextResponse.json(
      { error: "Code ou e-mail invalide." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
