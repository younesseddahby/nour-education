"use client";

/**
 * Test de niveau Manara : choix matière/niveau/objectif → 8 questions →
 * coordonnées + consentement → résultat re-noté côté serveur (le score
 * du navigateur n'est jamais cru ; la banque est publique, comme en
 * phase 1 — c'est un test d'orientation, pas un examen surveillé).
 */
import { useMemo, useState, type FormEvent } from "react";
import {
  GOALS, SCHOOL_LEVELS, selectQuestions, SUBJECTS,
  type GradeResult, type Recommendation,
} from "@/lib/domain/manara";
import { btnCls, cardCls, Field, Icon, inputCls, Pill, SectionTitle } from "./ui";

interface Outcome { reference: string; result: GradeResult; reco: Recommendation }

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Votre profil", "8 questions", "Résultat expliqué"];
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Étapes du test">
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "current" : "todo";
        return (
          <li key={label} className="flex items-center gap-2">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              state === "done"
                ? "bg-emerald text-white"
                : state === "current"
                  ? "bg-royal text-white"
                  : "border border-line-strong bg-white text-muted"}`}>
              {state === "done" ? <Icon name="check" className="h-3.5 w-3.5" /> : n}
            </span>
            <span className={`text-sm ${state === "todo" ? "text-muted" : "font-semibold text-ink"}`}>
              {label}
            </span>
            {n < steps.length && <span className="mx-1 h-px w-6 bg-line-strong" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export function TestClient({ slug, centreName }: { slug: string; centreName: string }) {
  const [subject, setSubject] = useState("mathematiques");
  const [level, setLevel] = useState("college");
  const [goal, setGoal] = useState("rattrapage");
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(Array(8).fill(null));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const questions = useMemo(
    () => (started ? selectQuestions(subject, level) : []),
    [started, subject, level],
  );
  const answered = answers.filter((a) => a !== null).length;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/public/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug, subject, level, goal, answers,
        parentName: fd.get("parentName"), studentName: fd.get("studentName"),
        phone: fd.get("phone"), email: fd.get("email") || "",
        consent: fd.get("consent") === "on", website: fd.get("website") || "",
      }),
    });
    setBusy(false);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setError(body.error ?? "Envoi impossible."); return; }
    setOutcome(body as Outcome);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (outcome) {
    const { result, reco, reference } = outcome;
    return (
      <div className="space-y-6">
        <Steps current={3} />
        <section className="rounded-3xl bg-royal p-7 text-white sm:p-8" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/75">
            Résultat — référence <span className="select-all font-mono">{reference}</span>
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
            <p className="text-5xl font-black tracking-tight">{result.scorePct} %</p>
            <p className="pb-1.5 text-xl font-bold">{result.bandLabel}</p>
          </div>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/90">
            {result.correctCount}/{result.questionCount} bonnes réponses en {reco.subject}
            {" "}({reco.level}). {centreName} a reçu votre résultat et vous recontactera.
          </p>
        </section>

        <section className={cardCls}>
          <SectionTitle icon="target" tone="violet">Programme recommandé</SectionTitle>
          <p className="text-[15px] leading-relaxed text-ink">
            <strong>{reco.sessionsPerWeek} séance(s)/semaine</strong> pendant{" "}
            <strong>{reco.cycleWeeks} semaines</strong> ({reco.totalSessions} séances) — {reco.format}.
          </p>
          {reco.priorities.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold uppercase tracking-[0.08em] text-muted">
                Priorités de travail
              </h3>
              <ul className="mt-2 space-y-2">
                {reco.priorities.map((p) => (
                  <li key={p.skill} className="rounded-xl bg-violet-soft px-4 py-3 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <strong className="text-violet-deep">{p.skill}</strong>
                      <Pill tone="violet">{p.masteryPct} % de maîtrise</Pill>
                    </span>
                    <span className="mt-1 block text-ink-soft">{p.action}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {reco.extras.length > 0 && (
            <ul className="mt-4 list-disc space-y-1 ps-5 text-sm text-ink-soft">
              {reco.extras.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
          <h3 className="mt-5 text-sm font-bold uppercase tracking-[0.08em] text-muted">
            Pourquoi ce programme ?
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-ink-soft">
            {reco.reasons.map((r) => (
              <li key={r} className="flex items-start gap-2">
                <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /> {r}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-xl bg-royal-soft px-4 py-3 text-sm font-medium text-royal-deep">
            {reco.nextStep}
          </p>
        </section>

        <section className={cardCls}>
          <SectionTitle icon="book" tone="royal"
            sub="Chaque question, la bonne réponse et l'explication — pour comprendre, pas seulement noter.">
            Correction expliquée
          </SectionTitle>
          <ol className="space-y-3">
            {result.corrections.map((c, i) => (
              <li key={c.id}
                className={`rounded-2xl border p-4 ${
                  c.correct
                    ? "border-emerald/30 bg-emerald-soft/50"
                    : "border-rose/30 bg-rose-soft/50"}`}>
                <p className="flex flex-wrap items-start gap-2 font-medium text-ink">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white ${
                    c.correct ? "bg-emerald" : "bg-rose"}`}>
                    {i + 1}
                  </span>
                  <span className="flex-1">{c.question}</span>
                  {c.correct
                    ? <Pill tone="emerald"><Icon name="check" className="h-3.5 w-3.5" /> Correct</Pill>
                    : <Pill tone="rose"><Icon name="x" className="h-3.5 w-3.5" /> À revoir</Pill>}
                </p>
                <p className="mt-2 ps-8 text-sm text-ink-soft">
                  Bonne réponse : <strong className="text-ink">{c.choices[c.answer]}</strong>
                  {c.given !== null && !c.correct && <> · votre réponse : {c.choices[c.given]}</>}
                  {c.given === null && <> · sans réponse</>}
                </p>
                <p className="mt-1 ps-8 text-sm leading-relaxed text-muted">{c.explanation}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-5">
        <Steps current={1} />
        <form className={`${cardCls} space-y-4 p-6 sm:p-7`}
          onSubmit={(e) => { e.preventDefault(); setStarted(true); }}>
          <SectionTitle icon="compass" tone="violet"
            sub="8 questions adaptées à la matière et au niveau, correction expliquée à la fin.">
            Par où commencer ?
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Matière">
              <select className={inputCls} value={subject}
                onChange={(e) => setSubject(e.target.value)}>
                {Object.entries(SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Niveau scolaire">
              <select className={inputCls} value={level}
                onChange={(e) => setLevel(e.target.value)}>
                {Object.entries(SCHOOL_LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Objectif">
              <select className={inputCls} value={goal}
                onChange={(e) => setGoal(e.target.value)}>
                {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
          <button className={`${btnCls} w-full py-3 sm:w-auto sm:px-8`}>
            Commencer les 8 questions <Icon name="arrow" className="h-4 w-4" />
          </button>
          <p className="text-xs leading-relaxed text-muted">
            Estimation, pas diagnostic officiel : 8 questions donnent une
            confiance « moyenne », confirmée lors de la séance d&apos;essai.
            Aucun compte requis.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Steps current={2} />
        <p className="text-sm font-medium text-muted" aria-live="polite">
          {answered}/8 réponses
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-paper-deep" role="progressbar"
        aria-valuenow={answered} aria-valuemin={0} aria-valuemax={8}
        aria-label="Progression du test">
        <div className="h-full rounded-full bg-royal transition-all"
          style={{ width: `${(answered / 8) * 100}%` }} />
      </div>

      <form onSubmit={submit} className="space-y-5">
        <ol className="space-y-4">
          {questions.map((q, i) => (
            <li key={q.id} className={cardCls}>
              <fieldset>
                <legend className="flex w-full flex-wrap items-center gap-2 font-semibold text-ink">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-royal-soft text-xs font-bold text-royal-deep">
                    {i + 1}
                  </span>
                  <span className="flex-1">{q.question}</span>
                  <Pill tone="violet">{q.skill}</Pill>
                </legend>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.choices.map((choice, ci) => (
                    <label key={ci}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition ${
                        answers[i] === ci
                          ? "border-royal bg-royal-soft font-semibold text-royal-deep"
                          : "border-line-strong bg-white text-ink-soft hover:border-royal/50 hover:bg-paper"}`}>
                      <input type="radio" name={`q-${q.id}`}
                        checked={answers[i] === ci}
                        onChange={() => setAnswers((a) => a.map((v, j) => (j === i ? ci : v)))} />
                      {choice}
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>

        <section className={cardCls}>
          <SectionTitle icon="send" tone="royal"
            sub="Le centre reçoit le résultat expliqué et vous recontacte — sans compte, sans paiement en ligne.">
            Recevoir le résultat et être recontacté
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nom du parent">
              <input name="parentName" required minLength={2} className={inputCls}
                autoComplete="name" />
            </Field>
            <Field label="Nom de l'élève">
              <input name="studentName" required minLength={2} className={inputCls} />
            </Field>
            <Field label="Téléphone (Maroc)">
              <input name="phone" required inputMode="tel" autoComplete="tel"
                placeholder="06 12 34 56 78" className={inputCls} />
            </Field>
            <Field label="E-mail (optionnel)">
              <input name="email" type="email" autoComplete="email" className={inputCls} />
            </Field>
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off"
            className="hidden" aria-hidden="true" />
          <label className="mt-4 flex items-start gap-2 text-sm text-ink-soft">
            <input type="checkbox" name="consent" required className="mt-1" />
            J&apos;accepte que {centreName} reçoive ce résultat et me recontacte.
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-soft px-4 py-2.5 text-sm font-medium text-rose-deep">
              {error}
            </p>
          )}
          <button disabled={busy} className={`${btnCls} mt-5 w-full py-3 sm:w-auto sm:px-8`}>
            {busy ? "Notation…" : "Voir mon résultat expliqué"}
            {!busy && <Icon name="arrow" className="h-4 w-4" />}
          </button>
          {answered < 8 && (
            <p className="mt-2 text-xs text-muted">
              Vous pouvez envoyer même sans répondre à tout — les questions
              sans réponse comptent comme « à revoir » dans la correction.
            </p>
          )}
        </section>
      </form>
    </div>
  );
}
