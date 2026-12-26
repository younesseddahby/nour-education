"use client";

/**
 * Réservation Sawtna : conversation vocale (Web Speech API, fr-FR) avec
 * repli texte intégral. Le moteur déterministe tourne dans le navigateur ;
 * la demande confirmée est envoyée au serveur qui la revalide et la crée
 * dans le back-office du centre.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  BookingEngine, DEMO_FULL_SLOTS, type Booking, type Reply,
} from "@/lib/domain/sawtna";

interface Msg { from: "bot" | "user"; text: string }

type SpeechRecognitionLike = {
  lang: string; interimResults: boolean;
  onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start: () => void; stop: () => void;
};

export function BookingClient({
  slug, centreName, isDemo, booked,
}: {
  slug: string; centreName: string; isDemo: boolean; booked: string[];
}) {
  const engineRef = useRef<BookingEngine | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [options, setOptions] = useState<string[]>([]);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [done, setDone] = useState(false);
  const [reference, setReference] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceOk, setVoiceOk] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const engine = new BookingEngine({
      centreName,
      booked: new Set(booked),
      fullSlots: isDemo ? DEMO_FULL_SLOTS : new Set(),
    });
    engineRef.current = engine;
    const first = engine.start();
    setMessages([{ from: "bot", text: first.message }]);
    setOptions(first.options);
    setBooking({ ...first.booking });
    const w = window as unknown as Record<string, unknown>;
    setVoiceOk(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, [centreName, isDemo, booked]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  async function apply(reply: Reply) {
    setMessages((m) => [...m, { from: "bot", text: reply.message }]);
    setOptions(reply.options);
    setBooking({ ...reply.booking });
    if (reply.state === "done") {
      setDone(true);
      // L'envoi serveur attend le consentement explicite ci-dessous.
    }
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || !engineRef.current) return;
    setMessages((m) => [...m, { from: "user", text: trimmed }]);
    void apply(engineRef.current.handle(trimmed));
  }

  function listen() {
    const w = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "fr-FR";
    rec.interimResults = false;
    rec.onresult = (e) => send(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function submitBooking() {
    if (!booking) return;
    setError("");
    const res = await fetch("/api/public/booking", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug, course: booking.course, level: booking.level, day: booking.day,
        dayDate: booking.dayDate, time: booking.time, name: booking.name,
        phone: booking.phone, consent, website: "",
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setError(body.error ?? "Envoi impossible."); return; }
    setReference(body.reference);
    speak(`Réservation transmise. Votre référence : ${body.reference.split("").join(" ")}`);
  }

  function onTextSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    send(String(fd.get("text") ?? ""));
    e.currentTarget.reset();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <section className="rounded-3xl border border-teal-deep/15 bg-white shadow-sm overflow-hidden">
        <div ref={logRef} className="h-96 overflow-y-auto p-5 space-y-3" aria-live="polite" aria-label="Conversation de réservation">
          {messages.map((m, i) => (
            <div key={i} className={m.from === "user" ? "text-right" : ""}>
              <p className={`inline-block max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.from === "user"
                  ? "bg-teal-deep text-white rounded-br-sm"
                  : "bg-teal-soft rounded-bl-sm"}`}>
                {m.text}
              </p>
            </div>
          ))}
          {reference && (
            <p className="rounded-2xl bg-saffron-soft px-4 py-3 text-sm font-semibold" role="status">
              Demande transmise à {centreName}. Votre référence : {reference}.
              Le centre vous rappellera pour confirmer.
            </p>
          )}
        </div>

        {options.length > 0 && !reference && (
          <div className="flex flex-wrap gap-2 px-5 pb-3">
            {options.map((o) => (
              <button key={o} type="button" onClick={() => send(o)}
                className="rounded-full border border-teal px-4 py-1.5 text-sm font-medium text-teal-deep hover:bg-teal-soft">
                {o}
              </button>
            ))}
          </div>
        )}

        {done && !reference && (
          <div className="border-t border-teal-deep/10 px-5 py-4">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={consent}
                onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
              J'accepte que {centreName} reçoive cette demande et me recontacte.
            </label>
            {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}
            <button type="button" disabled={!consent} onClick={submitBooking}
              className="mt-3 rounded-full bg-teal-deep px-6 py-2.5 font-semibold text-white hover:bg-teal disabled:opacity-50">
              Transmettre ma demande au centre
            </button>
          </div>
        )}

        <form onSubmit={onTextSubmit} className="flex gap-2 border-t border-teal-deep/10 p-4">
          <label className="sr-only" htmlFor="booking-text">Votre réponse</label>
          <input id="booking-text" name="text" autoComplete="off"
            placeholder="Écrivez… ex. « cours d'anglais jeudi à 14h »"
            className="flex-1 rounded-full border border-teal-deep/25 px-4 py-2.5" />
          {voiceOk && (
            <button type="button" onClick={listen} aria-pressed={listening}
              className={`rounded-full px-5 py-2.5 font-semibold text-white ${listening ? "bg-clay" : "bg-saffron text-ink"}`}>
              {listening ? "J'écoute…" : "🎙 Parler"}
            </button>
          )}
          <button className="rounded-full bg-teal-deep px-5 py-2.5 font-semibold text-white hover:bg-teal">
            Envoyer
          </button>
        </form>
        {!voiceOk && (
          <p className="px-5 pb-4 text-xs text-ink/60">
            Reconnaissance vocale non disponible dans ce navigateur : le
            repli texte fonctionne entièrement (Chrome la prend en charge).
          </p>
        )}
      </section>

      <aside className="space-y-4">
        <section className="zellige rounded-3xl p-6 text-white">
          <h2 className="font-display text-xl font-bold text-saffron">Essayez de dire…</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>« Je veux un cours d'anglais jeudi à 14h »</li>
            <li>« Bghit cours de français, ana mubtadi »</li>
            <li>« Non, plutôt samedi » (correction)</li>
            <li>« Je m'appelle Sara Benali, 06 12 34 56 78 »</li>
          </ul>
        </section>
        <section className="rounded-3xl border border-teal-deep/15 bg-white p-6 shadow-sm" aria-label="Récapitulatif">
          <h2 className="font-display text-xl font-bold">Votre demande</h2>
          <dl className="mt-3 space-y-1.5 text-sm">
            {([
              ["Cours", booking?.course], ["Niveau", booking?.level],
              ["Jour", booking?.day], ["Heure", booking?.time],
              ["Nom", booking?.name], ["Téléphone", booking?.phone],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-ink/60">{label}</dt>
                <dd className="font-medium">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-ink/60">
            Compréhension par règles déterministes (français + darija
            translittérée), sans clé API. La voix du navigateur ne gère pas
            bien la darija en alphabet arabe : limite annoncée.
          </p>
        </section>
      </aside>
    </div>
  );
}
