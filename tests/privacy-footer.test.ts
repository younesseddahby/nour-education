import { readFileSync } from "node:fs";
import path from "node:path";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({
  currentUser: async () => null,
}));
vi.mock("@/lib/db", () => ({
  isDemoMode: () => false,
}));

import HomePage from "@/app/page";
import RootLayout from "@/app/layout";
import { POST as demoAdminPost } from "@/app/api/demo/route";
import { POST as demoStudentPost } from "@/app/api/demo/eleve/route";

// Vitest transforms JSX in app files with the classic runtime here.
(globalThis as typeof globalThis & { React: typeof React }).React = React;

describe("confidentialité publique et footer", () => {
  it("la page d'accueil ne liste aucun centre ni démo", async () => {
    const html = renderToStaticMarkup(
      await HomePage({ searchParams: Promise.resolve({}) }),
    );
    expect(html).not.toContain("Centres sur la plateforme");
    expect(html).not.toContain("Zix");
    expect(html.toLowerCase()).not.toContain("démo");
    expect(html).toContain("Créer mon centre");
    expect(html).toContain("Se connecter");
  });

  it("le footer est professionnel, GitHub uniquement, licence MIT, sans portfolio", async () => {
    const html = renderToStaticMarkup(
      await RootLayout({ children: createElement("p", null, "Contenu") }),
    );
    expect(html).toContain("Plateforme");
    expect(html).toContain("Espace");
    expect(html).toContain("Contact");
    expect(html).toContain("GitHub");
    expect(html).toContain("© 2026 Nour Éducation");
    expect(html).toContain("licence MIT");
    expect(html).toContain("/confidentialite");
    expect(html).not.toContain("Tous droits réservés");
    expect(html).not.toContain("houssainebenadou@gmail.com");
    expect(html).not.toContain("El Houssaine Benadou");
    expect(html.toLowerCase()).not.toContain("projet portfolio");
    expect(html).not.toContain("Vitrine démo");
  });

  it("les sessions démo publiques sont désactivées", async () => {
    for (const post of [demoAdminPost, demoStudentPost]) {
      const res = await post();
      expect(res.status).toBe(404);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("la vitrine publique n'expose ni enseignant, salle ni effectif exact", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src/app/centre/[slug]/page.tsx"),
      "utf8",
    );
    expect(source).not.toContain("teacherName");
    expect(source).not.toContain("g.room");
    expect(source).not.toContain("{enrolled}/");
    expect(source).not.toContain("data.leads");
    expect(source).not.toContain("data.payments");
  });
});
