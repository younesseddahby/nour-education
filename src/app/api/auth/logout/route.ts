import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hashToken, SESSION_COOKIE } from "@/lib/auth";
import { getRepo } from "@/lib/db";

export async function POST() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await getRepo().deleteSession(hashToken(token));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
