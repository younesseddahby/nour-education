import { NextResponse } from "next/server";

/**
 * Accès démo public désactivé : aucune session n'est créée sans
 * authentification, afin qu'aucune donnée d'un centre ou d'une
 * demande ne soit visible par un visiteur.
 */
export async function POST() {
  return NextResponse.json({ error: "Accès indisponible." }, { status: 404 });
}
