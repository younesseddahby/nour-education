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
import {
  btnCls, btnGhostCls, cardCls, Field, Icon, inputCls, SectionTitle,
} from "./ui";

const initial: AdminFormState = {};

function StateMessage({ state }: { state: AdminFormState }) {
  return (
    <div aria-live="polite" className="space-y-2">
      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-soft px-3.5 py-2.5 text-sm font-medium text-rose-deep">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
        </p>
      )}
      {state.temporaryPassword && (
        <p role="status" className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-ink">
          Compte élève créé pour <strong>{state.email}</strong>. Mot de
          passe temporaire (affiché une seule fois, à transmettre à
          l&apos;élève) :{" "}
          <code className="select-all font-mono font-bold">{state.temporaryPassword}</code>
        </p>
      )}
    </div>
  );
}

export function AddStudentForm({
  groups, today,
}: { groups: { id: string; name: string }[]; today: string }) {
  const [state, action, pending] = useActionState(addStudent, initial);
  return (
    <form action={action} className={`${cardCls} mb-6`}>
      <SectionTitle icon="plus" tone="royal" sub="L'élève, son groupe et le contact parent pour les relances (absence, paiement).">
        Ajouter un élève
      </SectionTitle>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Nom de l'élève">
          <input name="name" required minLength={2} className={inputCls}
            placeholder="Ex. Sara Benali" />
        </Field>
        <Field label="Groupe">
          <select name="groupId" className={inputCls} defaultValue="">
            <option value="">Sans groupe</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Date de naissance">
          <input name="birthdate" type="date" max={today} className={inputCls} />
        </Field>
        <Field label="Téléphone de l'élève">
          <input name="phone" className={inputCls} inputMode="tel"
            autoComplete="tel" placeholder="06 12 34 56 78" />
        </Field>
        <Field label="Inscrit le">
          <input name="enrolledOn" type="date" defaultValue={today} className={inputCls} />
        </Field>
        <Field label="E-mail du compte élève (optionnel)"
          hint="Crée aussi son accès à l'espace élève.">
          <input name="accountEmail" type="email" className={inputCls}
            placeholder="eleve@exemple.ma" />
        </Field>
      </div>
      <fieldset className="mt-5 rounded-2xl border border-line bg-paper p-4">
        <legend className="px-1.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">
          Contact parent / tuteur
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Nom du parent">
            <input name="parentName" className={inputCls} placeholder="Ex. Mme Benali" />
          </Field>
          <Field label="Téléphone du parent (WhatsApp)">
            <input name="parentPhone" className={inputCls} inputMode="tel"
              placeholder="06 12 34 56 78" />
          </Field>
          <Field label="E-mail du parent">
            <input name="parentEmail" type="email" className={inputCls}
              placeholder="parent@exemple.ma" />
          </Field>
        </div>
      </fieldset>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button disabled={pending} className={btnCls}>
          <Icon name="plus" className="h-4 w-4" />
          {pending ? "Ajout…" : "Ajouter l'élève"}
        </button>
        <div className="min-w-64 flex-1"><StateMessage state={state} /></div>
      </div>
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
        <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-emerald-deep">
          <Icon name="check" className="h-4 w-4" /> Élève inscrit.
        </p>
        <StateMessage state={state} />
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={leadId} />
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-soft">
          Inscrire dans le groupe
        </span>
        <select name="groupId" className={inputCls} defaultValue="">
          <option value="">Sans groupe</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-ink-soft">
          E-mail du compte élève (optionnel)
        </span>
        <input name="accountEmail" type="email" defaultValue={leadEmail}
          className={inputCls} placeholder="eleve@exemple.ma" />
      </label>
      <button disabled={pending} className={btnCls}>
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
        <p className="text-xs text-muted">
          Compte : <span className="font-medium text-ink-soft">{accountEmail ?? createState.email}</span>
        </p>
        <form action={resetAction}>
          <input type="hidden" name="studentId" value={studentId} />
          <button disabled={resetting} className={`${btnGhostCls} px-3 py-1.5 text-[13px]`}>
            <Icon name="key" className="h-3.5 w-3.5" />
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
      <button disabled={creating} className={`${btnGhostCls} px-3 py-1.5 text-[13px]`}>
        {creating ? "…" : "Créer le compte"}
      </button>
      <StateMessage state={state} />
    </form>
  );
}
