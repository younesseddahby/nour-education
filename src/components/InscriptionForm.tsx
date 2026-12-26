"use client";

import { useState, type FormEvent } from "react";

const inputCls =
  "w-full rounded-xl border border-teal-deep/25 px-4 py-2.5 focus:border-teal";
const labelCls = "block text-sm font-semibold mb-1";

const LANGUAGES = [
  "Anglais", "Français", "Espagnol", "Allemand", "Arabe",
  "Mathématiques", "Physique-Chimie", "Soutien scolaire", "Autre",
];
const LEVELS = ["Je ne sais pas", "A1", "A2", "B1", "B2", "C1"];

/** Formulaire public de demande d'inscription d'un élève. */
export function InscriptionForm({ slug, centreName }: { slug: string; centreName: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const ageRaw = String(fd.get("age") ?? "").trim();
    const birthRaw = String(fd.get("birthDate") ?? "").trim();
    const res = await fetch("/api/public/inscription", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug,
        studentName: String(fd.get("studentName") ?? ""),
        birthDate: birthRaw || null,
        age: ageRaw ? Number(ageRaw) : null,
        parentName: String(fd.get("parentName") ?? ""),
        phone: String(fd.get("phone") ?? ""),
        email: String(fd.get("email") ?? ""),
        language: String(fd.get("language") ?? "Anglais"),
        level: String(fd.get("level") ?? "Je ne sais pas"),
        note: String(fd.get("note") ?? ""),
        consent: fd.get("consent") === "on",
        website: String(fd.get("website") ?? ""),
      }),
    });
    setBusy(false);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(body.error ?? "Une erreur est survenue.");
      return;
    }
    setReference(body.reference ?? "");
  }

  if (reference) {
    return (
      <div className="rounded-2xl bg-teal-soft p-6" role="status">
        <h2 className="font-display text-2xl font-bold">Demande envoyée ✓</h2>
        <p className="mt-2 text-sm leading-relaxed">
          {centreName} a bien reçu votre demande d&apos;inscription
          (référence <strong>{reference}</strong>). Le centre vous
          recontactera pour confirmer le groupe et finaliser
          l&apos;inscription. Aucun paiement n&apos;est demandé en ligne.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <label className={labelCls} htmlFor="studentName">Nom de l&apos;élève *</label>
        <input id="studentName" name="studentName" required minLength={2}
          autoComplete="name" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="birthDate">Date de naissance</label>
        <input id="birthDate" name="birthDate" type="date" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="age">… ou âge</label>
        <input id="age" name="age" type="number" min={3} max={99}
          inputMode="numeric" className={inputCls} placeholder="Ex. 12" />
      </div>
      <div>
        <label className={labelCls} htmlFor="parentName">Nom du parent / tuteur</label>
        <input id="parentName" name="parentName" autoComplete="name" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="phone">Téléphone *</label>
        <input id="phone" name="phone" required inputMode="tel"
          autoComplete="tel" className={inputCls} placeholder="06 12 34 56 78" />
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls} htmlFor="email">E-mail (pour le compte élève, optionnel)</label>
        <input id="email" name="email" type="email" autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="language">Langue / matière souhaitée *</label>
        <select id="language" name="language" className={inputCls} defaultValue="Anglais">
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <div>
        <label className={labelCls} htmlFor="level">Niveau déclaré</label>
        <select id="level" name="level" className={inputCls} defaultValue="Je ne sais pas">
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className={labelCls} htmlFor="note">Message (optionnel)</label>
        <textarea id="note" name="note" rows={3} maxLength={500} className={inputCls}
          placeholder="Disponibilités, objectif, question…" />
      </div>
      {/* Honeypot anti-robot : invisible pour les humains */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
        className="hidden" />
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1" />
        <span>
          J&apos;accepte que {centreName} utilise ces informations pour
          traiter ma demande d&apos;inscription et me recontacter. *
        </span>
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800 sm:col-span-2">
          {error}
        </p>
      )}
      <button disabled={busy}
        className="rounded-full bg-teal-deep py-3 font-semibold text-white hover:bg-teal disabled:opacity-60 sm:col-span-2">
        {busy ? "Envoi…" : "Envoyer ma demande d'inscription"}
      </button>
    </form>
  );
}
