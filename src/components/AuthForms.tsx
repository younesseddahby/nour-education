"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DemoButton } from "./LogoutButton";

const inputCls =
  "w-full rounded-xl border border-teal-deep/25 px-4 py-2.5 focus:border-teal";
const labelCls = "block text-sm font-semibold mb-1";

function useSubmit(endpoint: string) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Une erreur est survenue.");
      return;
    }
    const body = await res.json().catch(() => ({}));
    router.push(typeof body.redirectTo === "string" ? body.redirectTo : "/app");
    router.refresh();
  }
  return { submit, error, busy };
}

export function LoginForm() {
  const { submit, error, busy } = useSubmit("/api/auth/login");
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label className={labelCls} htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="password">Mot de passe</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className={inputCls} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-teal-deep py-3 font-semibold text-white hover:bg-teal disabled:opacity-60">
        {busy ? "Connexion…" : "Se connecter"}
      </button>
      <DemoButton className="w-full rounded-full border-2 border-saffron py-3 font-semibold text-ink hover:bg-saffron-soft" />
    </form>
  );
}

export function RegisterForm() {
  const { submit, error, busy } = useSubmit("/api/auth/register");
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label className={labelCls} htmlFor="centreName">Nom du centre</label>
        <input id="centreName" name="centreName" required minLength={2} className={inputCls}
          placeholder="Ex. Centre Les Oliviers" />
        <p className="mt-1 text-xs text-ink/60">Sa vitrine publique sera créée automatiquement.</p>
      </div>
      <div>
        <label className={labelCls} htmlFor="city">Ville</label>
        <input id="city" name="city" className={inputCls} placeholder="Ex. Errachidia" />
      </div>
      <div>
        <label className={labelCls} htmlFor="name">Votre nom (admin du centre)</label>
        <input id="name" name="name" required minLength={2} autoComplete="name" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="password">Mot de passe (8 caractères minimum)</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={inputCls} />
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-teal-deep py-3 font-semibold text-white hover:bg-teal disabled:opacity-60">
        {busy ? "Création…" : "Créer mon centre"}
      </button>
    </form>
  );
}
