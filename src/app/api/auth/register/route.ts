import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, hashPassword, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { ensureDemo, getRepo } from "@/lib/db";
import { uniqueSlug } from "@/lib/services";

const schema = z.object({
  centreName: z.string().trim().min(2).max(80),
  city: z.string().trim().max(60).default(""),
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(72),
});

export async function POST(req: Request) {
  await ensureDemo();
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Vérifiez les champs : mot de passe de 8 caractères minimum." },
      { status: 400 },
    );
  }
  const { centreName, city, name, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const repo = getRepo();
  if (await repo.findUserByEmail(email)) {
    return NextResponse.json(
      { error: "Un compte existe déjà avec cet e-mail." }, { status: 409 });
  }
  const centre = await repo.createCentre({
    name: centreName, slug: await uniqueSlug(repo, centreName),
    city, description: "", isDemo: false,
  });
  const user = await repo.createUser({
    centreId: centre.id, email, name, role: "admin", studentId: null,
    passwordHash: await hashPassword(password),
  });
  const token = await createSession(repo, user.id);
  const res = NextResponse.json({ ok: true, slug: centre.slug });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
