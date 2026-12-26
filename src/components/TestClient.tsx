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

const inputCls = "w-full rounded-xl border border-teal-deep/25 px-4 py-2.5";
const labelCls = "block text-sm font-semibold mb-1";

interface Outcome { reference: string; result: GradeResult; reco: Recommendation }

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
        <section className="zellige rounded-3xl p-8 text-white" aria-live="polite">
          <p className="text-sm uppercase tracking-wide text-saffron">Résultat — référence {reference}</p>
          <h2 className="font-display mt-2 text-4xl font-bold">
            {result.scorePct} % · {result.bandLabel}
          </h2>
          <p className="mt-2 text-white/90">
            {result.correctCount}/{result.questionCount} bonnes réponses en {reco.subject}
            {" "}({reco.level}). {centreName} a reçu votre résultat et vous recontactera.
          </p>
        </section>

        <section className="rounded-2xl border border-teal-deep/15 bg-white p-6 shadow-sm">
          <h3 className="font-display text-2xl font-bold">Programme recommandé</h3>
          <p className="mt-2">
            <strong>{reco.sessionsPerWeek} séance(s)/semaine</strong> pendant{" "}
            <strong>{reco.cycleWeeks} semaines</strong> ({reco.totalSessions} séances) — {reco.format}.
          </p>
          {reco.priorities.length > 0 && (
            <>
              <h4 className="mt-4 font-semibold">Priorités</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {reco.priorities.map((p) => (
                  <li key={p.skill}><strong>{p.skill}</strong> ({p.masteryPct} %) : {p.action}</li>
                ))}
              </ul>
            </>
          )}
          {reco.extras.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {reco.extras.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
          <h4 className="mt-4 font-semibold">Pourquoi ce programme ?</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink/80">
            {reco.reasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
          <p className="mt-4 rounded-xl bg-saffron-soft px-4 py-3 text-sm">{reco.nextStep}</p>
        </section>

        <section className="rounded-2xl border border-teal-deep/15 bg-white p-6 shadow-sm">
          <h3 className="font-display text-2xl font-bold">Correction expliquée</h3>
          <ol className="mt-4 space-y-4">
            {result.corrections.map((c, i) => (
              <li key={c.id} className="border-b border-teal-deep/10 pb-3 last:border-0">
                <p className="font-medium">
                  {i + 1}. {c.question}{" "}
                  <span className={c.correct ? "text-teal font-semibold" : "text-clay font-semibold"}>
                    {c.correct ? "✓ correct" : "✗ à revoir"}
                  </span>
                </p>
                <p className="text-sm text-ink/75">
                  Bonne réponse : <strong>{c.choices[c.answer]}</strong>
                  {c.given !== null && !c.correct && <> · votre réponse : {c.choices[c.given]}</>}
                  {c.given === null && <> · sans réponse</>}
                </p>
                <p className="text-sm text-ink/75">{c.explanation}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  if (!started) {
    return (
      <form
        className="space-y-4 rounded-2xl border border-teal-deep/15 bg-white p-6 shadow-sm"
        onSubmit={(e) => { e.preventDefault(); setStarted(true); }}
      >
        <div>
          <label className={labelCls} htmlFor="subject">Matière</label>
          <select id="subject" className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)}>
            {Object.entries(SUBJECTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="level">Niveau scolaire</label>
          <select id="level" className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)}>
            {Object.entries(SCHOOL_LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="goal">Objectif</label>
          <select id="goal" className={inputCls} value={goal} onChange={(e) => setGoal(e.target.value)}>
            {Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button className="w-full rounded-full bg-teal-deep py-3 font-semibold text-white hover:bg-teal">
          Commencer les 8 questions
        </button>
        <p className="text-xs text-ink/60">
          Estimation, pas diagnostic officiel : 8 questions donnent une
          confiance « moyenne », confirmée lors de la séance d'essai.
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <ol className="space-y-5">
        {questions.map((q, i) => (
          <li key={q.id} className="rounded-2xl border border-teal-deep/15 bg-white p-5 shadow-sm">
            <fieldset>
              <legend className="font-medium">
                {i + 1}. {q.question}
                <span className="ml-2 text-xs text-ink/50">{q.skill}</span>
              </legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.choices.map((choice, ci) => (
                  <label key={ci}
                    className={`cursor-pointer rounded-xl border px-4 py-2.5 text-sm ${
                      answers[i] === ci
                        ? "border-teal bg-teal-soft font-semibold"
                        : "border-teal-deep/20 hover:bg-paper"}`}>
                    <input
                      type="radio" name={`q-${q.id}`} className="mr-2"
                      checked={answers[i] === ci}
                      onChange={() => setAnswers((a) => a.map((v, j) => (j === i ? ci : v)))}
                    />
                    {choice}
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-teal-deep/15 bg-white p-6 shadow-sm">
        <h2 className="font-display text-2xl font-bold">Recevoir le résultat et être recontacté</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls} htmlFor="parentName">Nom du parent</label>
            <input id="parentName" name="parentName" required minLength={2} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="studentName">Nom de l'élève</label>
            <input id="studentName" name="studentName" required minLength={2} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="phone">Téléphone (Maroc)</label>
            <input id="phone" name="phone" required inputMode="tel" placeholder="06 12 34 56 78" className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="email">E-mail (optionnel)</label>
            <input id="email" name="email" type="email" className={inputCls} />
          </div>
        </div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off"
          className="hidden" aria-hidden="true" />
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          J'accepte que {centreName} reçoive ce résultat et me recontacte.
        </label>
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
        <button disabled={busy}
          className="mt-5 w-full rounded-full bg-teal-deep py-3 font-semibold text-white hover:bg-teal disabled:opacity-60">
          {busy ? "Notation…" : "Voir mon résultat expliqué"}
        </button>
      </section>
    </form>
  );
}
