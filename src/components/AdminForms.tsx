"use client";

/**
 * Formulaires admin avec retour d'état : quand un compte élève est
 * créé, le mot de passe temporaire généré s'affiche une seule fois
 * ici (jamais dans l'URL, jamais stocké en clair).
 */
import { useActionState } from "react";
import {
  addStudent, convertLead, createAccountForStudent, resetAccountPassword,
  type AdminFormState,
} from "@/app/app/actions";
import { btnCls, btnGhostCls, cardCls, Field, inputCls } from "./ui";

const initial: AdminFormState = {};

function StateMessage({ state }: { state: AdminFormState }) {
  return (
    <>
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state.temporaryPassword && (
        <p role="status" className="rounded-xl bg-saffron-soft px-3 py-2 text-sm">
          Compte élève créé pour <strong>{state.email}</strong>. Mot de
          passe temporaire (affiché une seule fois, à transmettre à
          l&apos;élève) :{" "}
          <code className="font-bold select-all">{state.temporaryPassword}</code>
        </p>
      )}
    </>
  );
}

export function AddStudentForm({
  groups, today,
}: { groups: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(addStudent, initial);
  return (
    <form action={action} className={`${cardCls} mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3`}>
      <Field label="Nom de l'élève">
        <input name="name" required minLength={2} className={inputCls} />
      </Field>
      <Field label="Groupe">
        <select name="groupId" className={inputCls} defaultValue="">
          <option value="">Sans groupe</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </Field>
      <Field label="Téléphone">
        <input name="phone" className={inputCls} inputMode="tel" />
      </Field>
      <Field label="Inscrit le">
        <input name="enrolledOn" type="date" defaultValue={today} className={inputCls} />
      </Field>
      <Field label="E-mail du compte élève (optionnel)">
        <input name="accountEmail" type="email" className={inputCls}
          placeholder="eleve@exemple.ma" />
      </Field>
      <div className="flex items-end">
        <button disabled={pending} className={`${btnCls} w-full disabled:opacity-60`}>
          {pending ? "Ajout…" : "Ajouter l'élève"}
        </button>
      </div>
      <div className="sm:col-span-2 lg:col-span-3"><StateMessage state={state} /></div>
    </form>
  );
}

export function ConvertLeadForm({
  leadId, leadEmail, groups,
}: {
  leadId: string; leadEmail: string;
  groups: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(convertLead, initial);
  if (state.ok) {
    return (
      <div className="space-y-2">
        <p role="status" className="text-sm font-semibold text-teal-deep">
          ✓ Élève inscrit.
        </p>
        <StateMessage state={state} />
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={leadId} />
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink/70">
          Inscrire dans le groupe
        </span>
        <select name="groupId" className={inputCls} defaultValue="">
          <option value="">Sans groupe</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink/70">
          E-mail du compte élève (optionnel)
        </span>
        <input name="accountEmail" type="email" defaultValue={leadEmail}
          className={inputCls} placeholder="eleve@exemple.ma" />
      </label>
      <button disabled={pending} className={`${btnCls} disabled:opacity-60`}>
        {pending ? "Conversion…" : "Convertir en élève"}
      </button>
      <StateMessage state={state} />
    </form>
  );
}

/** Cellule compte élève dans la liste des élèves (admin). */
export function StudentAccountCell({
  studentId, accountEmail,
}: { studentId: string; accountEmail: string | null }) {
  const [createState, createAction, creating] =
    useActionState(createAccountForStudent, initial);
  const [resetState, resetAction, resetting] =
    useActionState(resetAccountPassword, initial);
  const state = createState.temporaryPassword || createState.error
    ? createState : resetState;

  if (accountEmail || createState.temporaryPassword) {
    return (
      <div className="space-y-1.5 text-left">
        <p className="text-xs text-ink/70">
          Compte : {accountEmail ?? createState.email}
        </p>
        <form action={resetAction}>
          <input type="hidden" name="studentId" value={studentId} />
          <button disabled={resetting} className={`${btnGhostCls} disabled:opacity-60`}>
            {resetting ? "…" : "Nouveau mot de passe"}
          </button>
        </form>
        <StateMessage state={state} />
      </div>
    );
  }
  return (
    <form action={createAction} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="studentId" value={studentId} />
      <input name="accountEmail" type="email" required
        aria-label="E-mail du compte élève" placeholder="eleve@exemple.ma"
        className={`${inputCls} max-w-44`} />
      <button disabled={creating} className={`${btnGhostCls} disabled:opacity-60`}>
        {creating ? "…" : "Créer le compte"}
      </button>
      <StateMessage state={state} />
    </form>
  );
}
