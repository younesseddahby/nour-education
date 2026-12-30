"use client";

/**
 * Formulaires d'authentification.
 * - Connexion : POST /api/auth/login
 * - Inscription : POST /api/auth/register — succès { redirectTo,
 *   recoveryCodes[] } (codes affichés une fois avant redirection) ou
 *   { ok, message } générique sans oracle (message + lien connexion).
 * - Mot de passe oublié : POST /api/auth/reset { email, code, newPassword },
 *   message de succès générique.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { btnCls, btnGhostCls, Field, Icon, inputCls } from "./ui";

function ErrorNote({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-soft px-4 py-2.5 text-sm font-medium text-rose-deep">
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {text}
    </p>
  );
}

async function postJson(endpoint: string, data: Record<string, unknown>) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { res, body };
}

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const { res, body } = await postJson("/api/auth/login", data);
      if (!res.ok) {
        setError(typeof body.error === "string" ? body.error : "Une erreur est survenue.");
        return;
      }
      router.push(typeof body.redirectTo === "string" ? body.redirectTo : "/app");
      router.refresh();
    } catch {
      setError("Connexion impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="E-mail">
        <input name="email" type="email" required autoComplete="email"
          placeholder="vous@exemple.ma" className={inputCls} />
      </Field>
      <Field label="Mot de passe">
        <input name="password" type="password" required
          autoComplete="current-password" className={inputCls} />
      </Field>
      <div className="text-right">
        <Link href="/mot-de-passe-oublie"
          className="text-sm font-semibold text-royal hover:text-royal-deep hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>
      <ErrorNote text={error} />
      <button disabled={busy} className={`${btnCls} w-full py-3`}>
        {busy ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [redirectTo, setRedirectTo] = useState("/app");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const { res, body } = await postJson("/api/auth/register", data);
      if (!res.ok) {
        setError(typeof body.error === "string" ? body.error : "Une erreur est survenue.");
        return;
      }
      if (Array.isArray(body.recoveryCodes) && body.recoveryCodes.length > 0) {
        // Codes affichés une seule fois, avant d'entrer dans le centre.
        setCodes(body.recoveryCodes.map(String));
        setRedirectTo(typeof body.redirectTo === "string" ? body.redirectTo : "/app");
        return;
      }
      if (typeof body.message === "string" && body.message) {
        // Réponse générique sans oracle : aucun indice sur l'existence du compte.
        setNotice(body.message);
        return;
      }
      router.push(typeof body.redirectTo === "string" ? body.redirectTo : "/app");
      router.refresh();
    } catch {
      setError("Création impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (codes) {
    return (
      <div aria-live="polite">
        <p className="flex items-center gap-2 rounded-xl bg-emerald-soft px-4 py-3 text-sm font-semibold text-emerald-deep">
          <Icon name="check" className="h-4 w-4 shrink-0" />
          Votre centre est créé. Bienvenue !
        </p>
        <h2 className="mt-6 text-lg font-bold tracking-tight text-ink">
          Vos codes de récupération
        </h2>
        <p className="mt-1.5 flex items-start gap-2 text-sm leading-relaxed text-warn">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          Ils ne seront plus jamais affichés. Copiez-les ou imprimez-les
          maintenant : ils permettent de réinitialiser votre mot de passe
          en cas d&apos;oubli. Chaque code ne sert qu&apos;une fois.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {codes.map((code) => (
            <li key={code}
              className="select-all rounded-xl border border-line bg-paper px-4 py-2.5 text-center font-mono text-sm font-bold tracking-wider text-ink">
              {code}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={btnGhostCls}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(codes.join("\n"));
                setCopied(true);
              } catch { setCopied(false); }
            }}>
            <Icon name="copy" className="h-4 w-4" /> {copied ? "Copiés !" : "Tout copier"}
          </button>
          <button type="button" className={btnGhostCls} onClick={() => window.print()}>
            <Icon name="printer" className="h-4 w-4" /> Imprimer
          </button>
        </div>
        <button type="button" className={`${btnCls} mt-6 w-full py-3`}
          onClick={() => { router.push(redirectTo); router.refresh(); }}>
          J&apos;ai noté mes codes — entrer dans mon centre
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (notice) {
    return (
      <div aria-live="polite">
        <p className="rounded-xl bg-royal-soft px-4 py-3 text-sm leading-relaxed text-royal-deep">
          {notice}
        </p>
        <Link href="/connexion" className={`${btnCls} mt-5 w-full py-3`}>
          Aller à la connexion <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Nom du centre" hint="Son espace privé et sa vitrine seront créés automatiquement.">
        <input name="centreName" required minLength={2} className={inputCls}
          placeholder="Ex. Centre Les Oliviers" autoComplete="organization" />
      </Field>
      <Field label="Ville">
        <input name="city" className={inputCls} placeholder="Ex. Errachidia"
          autoComplete="address-level2" />
      </Field>
      <Field label="Votre nom (admin du centre)">
        <input name="name" required minLength={2} autoComplete="name" className={inputCls} />
      </Field>
      <Field label="E-mail">
        <input name="email" type="email" required autoComplete="email"
          placeholder="vous@exemple.ma" className={inputCls} />
      </Field>
      <Field label="Mot de passe (8 caractères minimum)"
        hint="Des codes de récupération vous seront remis juste après la création.">
        <input name="password" type="password" required minLength={8}
          autoComplete="new-password" className={inputCls} />
      </Field>
      <ErrorNote text={error} />
      <button disabled={busy} className={`${btnCls} w-full py-3`}>
        {busy ? "Création…" : "Créer mon centre"}
      </button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const { res, body } = await postJson("/api/auth/reset", {
        email: String(fd.get("email") ?? ""),
        code: String(fd.get("code") ?? ""),
        newPassword: String(fd.get("newPassword") ?? ""),
      });
      if (!res.ok) {
        setError(typeof body.error === "string"
          ? body.error
          : "La réinitialisation a échoué. Vérifiez le code puis réessayez.");
        return;
      }
      setDone(true);
    } catch {
      setError("Envoi impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div aria-live="polite">
        <p className="flex items-start gap-2 rounded-xl bg-emerald-soft px-4 py-3 text-sm leading-relaxed text-emerald-deep">
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
          Si un compte correspond à cet e-mail et que le code est valide,
          votre mot de passe a été réinitialisé. Connectez-vous avec le
          nouveau mot de passe.
        </p>
        <Link href="/connexion" className={`${btnCls} mt-5 w-full py-3`}>
          Aller à la connexion <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="E-mail du compte">
        <input name="email" type="email" required autoComplete="email"
          placeholder="vous@exemple.ma" className={inputCls} />
      </Field>
      <Field label="Code de récupération"
        hint="Un des codes remis à la création du centre ou dans Paramètres. Chaque code ne sert qu'une fois.">
        <input name="code" required autoComplete="one-time-code"
          className={`${inputCls} font-mono tracking-wider`} placeholder="XXXX-XXXX" />
      </Field>
      <Field label="Nouveau mot de passe (8 caractères minimum)">
        <input name="newPassword" type="password" required minLength={8}
          autoComplete="new-password" className={inputCls} />
      </Field>
      <ErrorNote text={error} />
      <button disabled={busy} className={`${btnCls} w-full py-3`}>
        {busy ? "Réinitialisation…" : "Réinitialiser mon mot de passe"}
      </button>
    </form>
  );
}
