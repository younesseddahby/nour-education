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
import { btnCls, cardCls, Icon, Pill, SectionTitle } from "./ui";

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

  const filled = [booking?.course, booking?.level, booking?.day,
    booking?.time, booking?.name, booking?.phone].filter(Boolean).length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
      <section className="card overflow-hidden rounded-3xl" aria-label="Conversation de réservation">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-aqua-soft text-aqua">
            <Icon name="mic" className="h-4 w-4" />
          </span>
          <p className="font-semibold text-ink">Sawtna — réservation vocale</p>
          {listening ? (
            <Pill tone="rose">
              <span className="rec-dot h-2 w-2 rounded-full bg-rose" aria-hidden="true" />
              Écoute en cours…
            </Pill>
          ) : (
            <Pill tone="aqua">{voiceOk ? "Voix ou texte" : "Texte"}</Pill>
          )}
          <span className="ml-auto text-xs text-muted">{filled}/6 informations</span>
        </div>

        <div ref={logRef} className="h-96 space-y-3 overflow-y-auto bg-paper px-5 py-5"
          aria-live="polite" aria-label="Messages">
          {messages.map((m, i) => (
            <div key={i} className={m.from === "user" ? "text-right" : ""}>
              <p className={`inline-block max-w-[85%] rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed ${
                m.from === "user"
                  ? "rounded-br-md bg-ink text-white"
                  : "rounded-bl-md border border-line bg-white text-ink"}`}>
                {m.text}
              </p>
            </div>
          ))}
          {reference && (
            <div className="rounded-2xl border border-emerald/30 bg-emerald-soft px-5 py-4" role="status">
              <p className="flex items-center gap-2 font-semibold text-emerald-deep">
                <Icon name="check" className="h-5 w-5" />
                Demande transmise à {centreName}
              </p>
              <p className="mt-1.5 text-sm text-ink">
                Votre référence :{" "}
                <strong className="select-all font-mono tracking-wider">{reference}</strong>.
                Le centre vous rappellera pour confirmer la séance d&apos;essai.
              </p>
            </div>
          )}
        </div>

        {options.length > 0 && !reference && (
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
            {options.map((o) => (
              <button key={o} type="button" onClick={() => send(o)}
                className="rounded-full border border-line-strong bg-white px-4 py-1.5 text-sm font-medium text-ink-soft transition hover:border-royal hover:bg-royal-soft hover:text-royal-deep">
                {o}
              </button>
            ))}
          </div>
        )}

        {done && !reference && (
          <div className="border-t border-line bg-royal-soft/60 px-5 py-4">
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" checked={consent}
                onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
              J&apos;accepte que {centreName} reçoive cette demande et me recontacte.
            </label>
            {error && (
              <p role="alert" className="mt-2 rounded-xl bg-rose-soft px-4 py-2 text-sm font-medium text-rose-deep">
                {error}
              </p>
            )}
            <button type="button" disabled={!consent} onClick={submitBooking}
              className={`${btnCls} mt-3`}>
              <Icon name="send" className="h-4 w-4" />
              Transmettre ma demande au centre
            </button>
          </div>
        )}

        <form onSubmit={onTextSubmit} className="flex flex-wrap gap-2 border-t border-line p-4">
          <label className="sr-only" htmlFor="booking-text">Votre réponse</label>
          <input id="booking-text" name="text" autoComplete="off"
            placeholder="Écrivez… ex. « cours d'anglais jeudi à 14h »"
            className="min-w-52 flex-1 rounded-full border border-line-strong px-4 py-2.5 text-sm" />
          {voiceOk && (
            <button type="button" onClick={listen} aria-pressed={listening}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition ${
                listening ? "bg-rose" : "bg-aqua hover:bg-aqua-deep"}`}>
              {listening ? (
                <>
                  <span className="rec-dot h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
                  J&apos;écoute…
                </>
              ) : (
                <>
                  <Icon name="mic" className="h-4 w-4" /> Parler
                </>
              )}
            </button>
          )}
          <button className={btnCls}>Envoyer</button>
        </form>
        {!voiceOk && (
          <p className="px-5 pb-4 text-xs text-muted">
            Reconnaissance vocale non disponible dans ce navigateur : le
            repli texte fonctionne entièrement (Chrome la prend en charge).
          </p>
        )}
      </section>

      <aside className="space-y-5">
        <section className="rounded-3xl bg-aqua p-6 text-white">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Icon name="chat" className="h-5 w-5" /> Essayez de dire…
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-white/95">
            <li>« Je veux un cours d&apos;anglais jeudi à 14h »</li>
            <li>« Bghit cours de français, ana mubtadi »</li>
            <li>« Non, plutôt samedi » (correction)</li>
            <li>« Je m&apos;appelle Sara Benali, 06 12 34 56 78 »</li>
          </ul>
        </section>
        <section className={cardCls} aria-label="Récapitulatif">
          <SectionTitle icon="clipboard" tone="aqua">Votre demande</SectionTitle>
          <dl className="space-y-2 text-sm">
            {([
              ["Cours", booking?.course], ["Niveau", booking?.level],
              ["Jour", booking?.day], ["Heure", booking?.time],
              ["Nom", booking?.name], ["Téléphone", booking?.phone],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4">
                <dt className="flex items-center gap-2 text-muted">
                  {value
                    ? <Icon name="check" className="h-4 w-4 text-emerald" />
                    : <span className="h-4 w-4 rounded-full border border-line-strong" aria-hidden="true" />}
                  {label}
                </dt>
                <dd className={value ? "font-semibold text-ink" : "text-muted"}>
                  {value ?? "à compléter"}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-paper-deep" role="img"
            aria-label={`${filled} informations sur 6`}>
            <div className="h-full rounded-full bg-aqua transition-all"
              style={{ width: `${(filled / 6) * 100}%` }} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Compréhension par règles déterministes (français + darija
            translittérée), sans clé API. La voix du navigateur ne gère pas
            bien la darija en alphabet arabe : limite annoncée.
          </p>
        </section>
      </aside>
    </div>
  );
}
