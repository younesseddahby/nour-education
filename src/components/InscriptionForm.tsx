"use client";

import { useState, type FormEvent } from "react";

import { btnCls, Field, Icon, inputCls } from "./ui";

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
      <div className="rounded-2xl border border-emerald/30 bg-emerald-soft p-6" role="status">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-emerald-deep">
          <Icon name="check" className="h-5 w-5" /> Demande envoyée
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink">
          {centreName} a bien reçu votre demande d&apos;inscription.
          Votre référence :{" "}
          <strong className="select-all font-mono tracking-wider">{reference}</strong>.
          Le centre vous recontactera pour confirmer le groupe et
          finaliser l&apos;inscription. Aucun paiement n&apos;est demandé en ligne.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[0.1em] text-muted">
          L&apos;élève
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Nom de l'élève *">
              <input name="studentName" required minLength={2}
                autoComplete="name" className={inputCls} placeholder="Ex. Sara Benali" />
            </Field>
          </div>
          <Field label="Date de naissance">
            <input name="birthDate" type="date" className={inputCls} />
          </Field>
          <Field label="… ou âge">
            <input name="age" type="number" min={3} max={99}
              inputMode="numeric" className={inputCls} placeholder="Ex. 12" />
          </Field>
          <Field label="Langue / matière souhaitée *">
            <select name="language" className={inputCls} defaultValue="Anglais">
              {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Niveau déclaré"
            hint="Pas sûr ? Le test de niveau gratuit vous orientera.">
            <select name="level" className={inputCls} defaultValue="Je ne sais pas">
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-xs font-bold uppercase tracking-[0.1em] text-muted">
          Le parent / tuteur
        </legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Nom du parent / tuteur">
            <input name="parentName" autoComplete="name" className={inputCls} />
          </Field>
          <Field label="Téléphone *">
            <input name="phone" required inputMode="tel"
              autoComplete="tel" className={inputCls} placeholder="06 12 34 56 78" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="E-mail (pour le compte élève, optionnel)">
              <input name="email" type="email" autoComplete="email" className={inputCls}
                placeholder="parent@exemple.ma" />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Message (optionnel)">
              <textarea name="note" rows={3} maxLength={500} className={inputCls}
                placeholder="Disponibilités, objectif, question…" />
            </Field>
          </div>
        </div>
      </fieldset>

      {/* Honeypot anti-robot : invisible pour les humains */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
        className="hidden" />
      <label className="flex items-start gap-2 text-sm text-ink-soft">
        <input name="consent" type="checkbox" required className="mt-1" />
        <span>
          J&apos;accepte que {centreName} utilise ces informations pour
          traiter ma demande d&apos;inscription et me recontacter. *
        </span>
      </label>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-soft px-4 py-2.5 text-sm font-medium text-rose-deep">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      <button disabled={busy} className={`${btnCls} w-full py-3`}>
        {busy ? "Envoi…" : "Envoyer ma demande d'inscription"}
        {!busy && <Icon name="send" className="h-4 w-4" />}
      </button>
      <p className="text-center text-xs text-muted">
        Sans compte et sans paiement en ligne : le centre vous recontacte
        pour confirmer le groupe.
      </p>
    </form>
  );
}
