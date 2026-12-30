"use client";

/**
 * Paramètres du compte : changement de mot de passe et codes de
 * récupération (affichés une seule fois, à copier/imprimer).
 */
import { useActionState, useState, useTransition } from "react";
import {
  changePasswordAction, generateRecoveryCodesAction,
} from "@/app/app/actions";
import {
  btnCls, btnGhostCls, cardCls, Field, Icon, inputCls, SectionTitle,
} from "./ui";

interface PasswordState { ok?: boolean; error?: string }

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(
    async (_prev: PasswordState, fd: FormData): Promise<PasswordState> => {
      if (String(fd.get("newPassword") ?? "") !== String(fd.get("confirmPassword") ?? "")) {
        return { error: "Les deux nouveaux mots de passe ne correspondent pas." };
      }
      return changePasswordAction(fd);
    },
    {} as PasswordState,
  );
  return (
    <form action={action} className="grid max-w-md gap-4">
      <Field label="Mot de passe actuel">
        <input name="currentPassword" type="password" required
          autoComplete="current-password" className={inputCls} />
      </Field>
      <Field label="Nouveau mot de passe (8 caractères minimum)">
        <input name="newPassword" type="password" required minLength={8}
          autoComplete="new-password" className={inputCls} />
      </Field>
      <Field label="Confirmer le nouveau mot de passe">
        <input name="confirmPassword" type="password" required minLength={8}
          autoComplete="new-password" className={inputCls} />
      </Field>
      <div aria-live="polite">
        {state.error && (
          <p role="alert" className="rounded-xl bg-rose-soft px-4 py-2.5 text-sm font-medium text-rose-deep">
            {state.error}
          </p>
        )}
        {state.ok && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-soft px-4 py-2.5 text-sm font-medium text-emerald-deep">
            <Icon name="check" className="h-4 w-4" /> Mot de passe mis à jour.
          </p>
        )}
      </div>
      <div>
        <button disabled={pending} className={btnCls}>
          {pending ? "Mise à jour…" : "Changer le mot de passe"}
        </button>
      </div>
    </form>
  );
}

export function RecoveryCodesPanel() {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function generate() {
    setError("");
    setCopied(false);
    startTransition(async () => {
      try {
        const result: unknown = await (
          generateRecoveryCodesAction as () => Promise<unknown>
        )();
        const list = Array.isArray(result)
          ? result
          : ((result as { codes?: unknown; recoveryCodes?: unknown })?.codes
            ?? (result as { recoveryCodes?: unknown })?.recoveryCodes);
        if (Array.isArray(list) && list.length > 0) {
          setCodes(list.map(String));
        } else {
          const msg = (result as { error?: unknown })?.error;
          setError(typeof msg === "string" && msg
            ? msg
            : "Aucun code n'a été généré. Réessayez.");
        }
      } catch {
        setError("La génération a échoué. Réessayez dans un instant.");
      }
    });
  }

  async function copyAll() {
    if (!codes) return;
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <p className="max-w-xl text-sm leading-relaxed text-muted">
        Les codes de récupération permettent de réinitialiser votre mot de
        passe si vous le perdez. Chaque code ne sert qu&apos;une fois.
        Générer de nouveaux codes invalide les anciens.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={generate} disabled={pending} className={btnCls}>
          <Icon name="key" className="h-4 w-4" />
          {pending ? "Génération…" : codes ? "Régénérer les codes" : "Générer mes codes de récupération"}
        </button>
        {codes && (
          <>
            <button type="button" onClick={copyAll} className={btnGhostCls}>
              <Icon name="copy" className="h-4 w-4" />
              {copied ? "Copiés !" : "Tout copier"}
            </button>
            <button type="button" onClick={() => window.print()} className={btnGhostCls}>
              <Icon name="printer" className="h-4 w-4" /> Imprimer
            </button>
          </>
        )}
      </div>
      <div aria-live="polite">
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-soft px-4 py-2.5 text-sm font-medium text-rose-deep">
            {error}
          </p>
        )}
        {codes && (
          <div className="mt-5 max-w-xl rounded-2xl border border-warn/40 bg-warn-soft p-5">
            <p className="flex items-start gap-2 text-sm font-semibold text-warn">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              Ces codes ne seront plus jamais affichés. Copiez-les ou
              imprimez-les maintenant et gardez-les en lieu sûr.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {codes.map((code) => (
                <li key={code}
                  className="select-all rounded-xl bg-white px-4 py-2.5 text-center font-mono text-sm font-bold tracking-wider text-ink">
                  {code}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export function SettingsSections() {
  return (
    <div className="space-y-5">
      <section className={cardCls} aria-labelledby="mdp">
        <SectionTitle icon="key" tone="royal">Mot de passe</SectionTitle>
        <h2 id="mdp" className="sr-only">Changer le mot de passe</h2>
        <ChangePasswordForm />
      </section>
      <section className={cardCls} aria-labelledby="codes">
        <SectionTitle icon="shield" tone="emerald">Codes de récupération</SectionTitle>
        <h2 id="codes" className="sr-only">Codes de récupération</h2>
        <RecoveryCodesPanel />
      </section>
    </div>
  );
}
