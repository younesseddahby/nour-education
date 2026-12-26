/**
 * Moteur Sawtna (phase 1) porté en TypeScript : machine à états déterministe
 * de réservation d'une séance d'essai, compréhension par règles (français +
 * darija translittérée), remplissage de créneaux en une phrase, corrections
 * à tout moment, aide progressive. Mêmes règles que le moteur Python
 * vérifié en phase 1 (17 tests). Le nom du centre et les créneaux déjà
 * réservés viennent de la base partagée (phase 2).
 */

export const COURSES: Record<string, [string, string[]]> = {
  anglais: ["Anglais", ["english", "anglais", "ingliziya", "lingliziya"]],
  francais: ["Français", ["français", "francais", "faransiya", "lfaransiya"]],
  espagnol: ["Espagnol", ["espagnol", "spanish", "spaniya", "sbanyouliya"]],
  allemand: ["Allemand", ["allemand", "german", "almaniya", "lalmaniya"]],
};
export const BOOKING_LEVELS: Record<string, [string, string[]]> = {
  debutant: ["Débutant (A1)", ["débutant", "debutant", "je débute", "je commence", "zéro", "zero", "a1", "mubtadi", "yallah bdina"]],
  elementaire: ["Élémentaire (A2)", ["élémentaire", "elementaire", "a2", "un peu", "chwiya", "quelques bases"]],
  intermediaire: ["Intermédiaire (B1-B2)", ["intermédiaire", "intermediaire", "moyen", "b1", "b2", "mzyan chwiya"]],
  avance: ["Avancé (C1)", ["avancé", "avance", "c1", "courant", "fluent", "très bon", "tres bon"]],
};
export const DAYS: Record<string, [number, string[]]> = {
  lundi: [0, ["lundi", "tnin", "letnin", "ltnin"]],
  mardi: [1, ["mardi", "tlat", "tleta", "ltlat"]],
  mercredi: [2, ["mercredi", "larba3", "larbaa", "larbe3"]],
  jeudi: [3, ["jeudi", "lkhmis", "khmis", "lkhames"]],
  vendredi: [4, ["vendredi", "jem3a", "jemaa", "ljom3a"]],
  samedi: [5, ["samedi", "sebt", "sabt", "ssebt"]],
};
export const ALL_SLOTS = ["09:00", "10:30", "14:00", "15:30", "17:00", "18:30"];
/** Créneaux fictifs « complets » de la démo phase 1 (centre démo uniquement). */
export const DEMO_FULL_SLOTS = new Set([
  "lundi|17:00", "mardi|09:00", "mercredi|18:30", "jeudi|10:30",
  "vendredi|15:30", "samedi|09:00", "samedi|10:30",
]);

export function availableSlots(
  day: string, booked: Set<string> = new Set(), full: Set<string> = new Set(),
): string[] {
  return ALL_SLOTS.filter((s) => !full.has(`${day}|${s}`) && !booked.has(`${day}|${s}`));
}

export type BookingState =
  | "start" | "course" | "level" | "day" | "time" | "name" | "phone"
  | "confirm" | "done" | "cancelled";

export interface Booking {
  course: string | null;
  level: string | null;
  day: string | null;
  dayDate: string | null; // YYYY-MM-DD
  time: string | null;
  name: string | null;
  phone: string | null;
  reference: string | null;
}

export interface Reply {
  state: BookingState;
  message: string;
  options: string[];
  booking: Booking;
  understood: boolean;
}

const FIELD_ORDER = ["course", "level", "day", "time", "name", "phone"] as const;
type Field = (typeof FIELD_ORDER)[number];

export function normalize(text: string): string {
  return text.toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9+: ]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function matchAlias(norm: string, table: Record<string, [string, string[]]>): string | null {
  const padded = ` ${norm} `;
  for (const [key, spec] of Object.entries(table)) {
    for (const alias of spec[1]) {
      if (padded.includes(` ${normalize(alias)} `)) return key;
    }
  }
  return null;
}

const DIGIT_WORDS: Record<string, string> = {
  zero: "0", un: "1", une: "1", deux: "2", trois: "3", quatre: "4",
  cinq: "5", six: "6", sept: "7", huit: "8", neuf: "9", sifr: "0",
  wahed: "1", jouj: "2", tlata: "3", reb3a: "4", khamsa: "5",
  setta: "6", seb3a: "7", tmanya: "8", tes3oud: "9",
};
const HOUR_WORDS: Record<string, number> = {
  huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13,
  quatorze: 14, quinze: 15, seize: 16, "dix sept": 17, "dix-sept": 17,
  "dix huit": 18, "dix-huit": 18, "dix neuf": 19, "dix-neuf": 19,
  vingt: 20, jouj: 14,
};

export function extractTime(norm: string): string | null {
  if (/(?<!apres )\bmidi\b/.test(norm)) return "12:00";
  let m = norm.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/);
  if (m) {
    let hour = Number(m[1]);
    const minute = Number(m[2] ?? 0);
    if (hour < 12 && /apres midi|soir|pm/.test(norm)) hour += 12;
    if (hour <= 23 && (minute === 0 || minute === 30)) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    }
    return null;
  }
  m = norm.match(/\b(\d{1,2})\s*heures?\b/);
  if (m) {
    let hour = Number(m[1]);
    if (hour < 12 && /apres midi|soir|pm/.test(norm)) hour += 12;
    if (hour <= 23) return `${String(hour).padStart(2, "0")}:00`;
    return null;
  }
  for (const [word, hour] of Object.entries(HOUR_WORDS)
    .sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`\\b${word.replace("-", "[- ]")}\\s*(?:heures?|h)\\b`);
    if (re.test(norm)) return `${String(hour).padStart(2, "0")}:00`;
  }
  return null;
}

export function extractPhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length < 9) {
    const spoken = normalize(raw).split(" ")
      .filter((w) => w in DIGIT_WORDS).map((w) => DIGIT_WORDS[w]).join("");
    if (spoken.length >= 9) digits = spoken;
  }
  if (digits.startsWith("212") && digits.length === 12) digits = "0" + digits.slice(3);
  return /^0[67]\d{8}$/.test(digits) ? digits : null;
}

const NAME_STOPWORDS = new Set([
  "je", "veux", "voudrais", "reserver", "cours", "rendez", "vous", "merci",
  "bonjour", "salam", "oui", "non", "plutot", "bghit", "ana", "smiti",
  "mon", "nom", "est", "appelle", "m",
]);

function cleanName(candidate: string): string | null {
  let words = candidate.trim().replace(/^[ .,!]+|[ .,!]+$/g, "").split(/\s+/).filter(Boolean);
  words = words.filter((w) => !NAME_STOPWORDS.has(normalize(w))).slice(0, 3);
  if (words.length === 0 || words.some((w) => w.length < 2)) return null;
  if (!words.every((w) => /^[A-Za-zÀ-ÿ' -]+$/.test(w))) return null;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}

export function extractName(raw: string): string | null {
  const patterns = [
    /je m[' ]appelle\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,40})/i,
    /mon nom est\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,40})/i,
    /(?:ana\s+)?smiti\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,40})/i,
    /c[' ]est\s+([A-ZÀ-Þ][A-Za-zÀ-ÿ' -]{1,40})/,
  ];
  for (const pat of patterns) {
    const m = raw.match(pat);
    if (m) {
      const name = cleanName(m[1]);
      if (name) return name;
    }
  }
  return null;
}

function bareName(raw: string): string | null {
  const cleaned = raw.trim().replace(/^[ .,!]+|[ .,!]+$/g, "");
  if (cleaned.split(/\s+/).length <= 3 && /^[A-Za-zÀ-ÿ' -]+$/.test(cleaned)) {
    return cleanName(cleaned);
  }
  return null;
}

const YES = new Set(["oui", "ouais", "daccord", "d accord", "parfait", "confirme",
  "je confirme", "cest bon", "c est bon", "ok", "wakha", "ah", "iyeh",
  "exactement", "volontiers"]);
const NO = new Set(["non", "pas", "jamais", "la", "lla", "annuler", "annule"]);
const CORRECTION_HINTS = ["plutot", "non", "change", "changer", "modifie",
  "modifier", "remplace", "au lieu", "beddel"];

export function bookingSummary(b: Booking): string {
  const parts: string[] = [];
  if (b.course) {
    parts.push(b.course === "anglais"
      ? `cours d'${COURSES[b.course][0].toLowerCase()}`
      : `cours de ${COURSES[b.course][0].toLowerCase()}`);
  }
  if (b.level) parts.push(`niveau ${BOOKING_LEVELS[b.level][0]}`);
  if (b.day) {
    let when = b.day;
    if (b.dayDate) {
      const [, m, d] = b.dayDate.split("-");
      when += ` ${Number(d)}/${m}`;
    }
    parts.push(when);
  }
  if (b.time) parts.push(`à ${b.time.replace(":", "h")}`);
  if (b.name) parts.push(`au nom de ${b.name}`);
  if (b.phone) parts.push(`téléphone ${b.phone}`);
  return parts.join(", ");
}

export interface EngineOptions {
  centreName: string;
  /** Créneaux déjà réservés, clés « jour|HH:MM » (depuis la base). */
  booked?: Set<string>;
  /** Créneaux fictifs complets (démo uniquement). */
  fullSlots?: Set<string>;
  today?: Date;
  referencePrefix?: string;
}

export class BookingEngine {
  booking: Booking = { course: null, level: null, day: null, dayDate: null,
    time: null, name: null, phone: null, reference: null };
  state: BookingState = "start";
  private misses = 0;
  private readonly today: Date;

  constructor(private opts: EngineOptions) {
    this.today = opts.today ?? new Date();
  }

  private slots(day: string): string[] {
    return availableSlots(day, this.opts.booked ?? new Set(), this.opts.fullSlots ?? new Set());
  }

  start(): Reply {
    this.state = "course";
    return {
      state: this.state, understood: true, booking: this.booking,
      message: `Bonjour et bienvenue chez ${this.opts.centreName} ! Je suis Sawtna, votre assistant de réservation. Quel cours souhaitez-vous essayer : anglais, français, espagnol ou allemand ?`,
      options: Object.values(COURSES).map((c) => c[0]),
    };
  }

  handle(utterance: string): Reply {
    const text = (utterance ?? "").trim();
    const norm = normalize(text);
    if (!norm) return this.miss("Je n'ai rien entendu. Pouvez-vous répéter ?");
    if (this.state === "done" || this.state === "cancelled") {
      return { state: this.state, understood: true, booking: this.booking, options: [],
        message: "Cette conversation est terminée. Recommencez pour une nouvelle réservation." };
    }
    if (/\b(recommencer|recommence|tout effacer|bda men jdid)\b/.test(norm)) {
      this.booking = { course: null, level: null, day: null, dayDate: null,
        time: null, name: null, phone: null, reference: null };
      this.misses = 0;
      return this.start();
    }
    if (/\b(annuler|annule|laisser tomber|khalliha)\b/.test(norm) && this.state !== "confirm") {
      this.state = "cancelled";
      return { state: this.state, understood: true, booking: this.booking, options: [],
        message: `Réservation annulée. À bientôt chez ${this.opts.centreName} !` };
    }
    const changed = this.extractSlots(text, norm);
    if (this.state === "confirm") return this.handleConfirm(norm, changed);
    if (Object.keys(changed).length > 0) {
      this.misses = 0;
      return this.advance(this.ack(changed), "time_unavailable" in changed);
    }
    return this.miss();
  }

  private extractSlots(raw: string, norm: string): Record<string, string> {
    const changed: Record<string, string> = {};
    const b = this.booking;
    const correcting = CORRECTION_HINTS.some((h) => norm.includes(h));

    const course = matchAlias(norm, COURSES);
    if (course && (b.course === null || correcting || this.state === "course")
        && course !== b.course) {
      b.course = course; changed.course = COURSES[course][0];
    }
    const level = matchAlias(norm, BOOKING_LEVELS);
    if (level && (b.level === null || correcting || this.state === "level")
        && level !== b.level) {
      b.level = level; changed.level = BOOKING_LEVELS[level][0];
    }
    const day = this.extractDay(norm);
    if (day && (b.day === null || correcting || this.state === "day") && day !== b.day) {
      b.day = day; b.dayDate = this.nextDate(day);
      changed.day = day.charAt(0).toUpperCase() + day.slice(1);
      if (b.time && !this.slots(day).includes(b.time)) b.time = null;
    }
    const time = extractTime(norm);
    if (time && (b.time === null || correcting || this.state === "time")) {
      if (b.day && !this.slots(b.day).includes(time)) {
        changed.time_unavailable = time;
      } else if (time !== b.time) {
        b.time = time; changed.time = time.replace(":", "h");
      }
    }
    let name = extractName(raw);
    const explicitName = name !== null;
    if (name === null && this.state === "name" && Object.keys(changed).length === 0) {
      name = bareName(raw);
    }
    if (name && (b.name === null || correcting || explicitName || this.state === "name")
        && name !== b.name) {
      b.name = name; changed.name = name;
    }
    const phone = extractPhone(raw);
    if (phone && (b.phone === null || correcting || this.state === "phone")
        && phone !== b.phone) {
      b.phone = phone; changed.phone = phone;
    }
    return changed;
  }

  private dayName(d: Date): string | null {
    const weekday = (d.getDay() + 6) % 7; // lundi = 0
    for (const [name, [wd]] of Object.entries(DAYS)) if (wd === weekday) return name;
    return null; // dimanche : fermé
  }

  private extractDay(norm: string): string | null {
    const plus = (days: number) => {
      const d = new Date(this.today); d.setDate(d.getDate() + days); return d;
    };
    if (/\b(aujourd hui|lyoum)\b/.test(norm)) return this.dayName(this.today);
    if (/\bapres demain\b/.test(norm)) return this.dayName(plus(2));
    if (/\b(demain|ghedda|ghadda)\b/.test(norm)) return this.dayName(plus(1));
    return matchAlias(norm, Object.fromEntries(
      Object.entries(DAYS).map(([k, v]) => [k, [k, v[1]]]),
    ) as Record<string, [string, string[]]>);
  }

  private nextDate(day: string): string {
    const target = DAYS[day][0];
    const current = (this.today.getDay() + 6) % 7;
    const d = new Date(this.today);
    d.setDate(d.getDate() + ((target - current + 7) % 7));
    return d.toISOString().slice(0, 10);
  }

  private ack(changed: Record<string, string>): string {
    if ("time_unavailable" in changed) {
      const free = this.booking.day ? this.slots(this.booking.day) : [];
      const listing = free.map((s) => s.replace(":", "h")).join(", ");
      return `Désolé, ${changed.time_unavailable.replace(":", "h")} n'est plus disponible ce jour-là. Créneaux libres : ${listing}. `;
    }
    const labels: Record<string, string> = { course: "cours", level: "niveau",
      day: "jour", time: "heure", name: "nom", phone: "téléphone" };
    const noted = Object.entries(changed).map(([k, v]) => `${labels[k]} : ${v}`);
    return `C'est noté (${noted.join(", ")}). `;
  }

  private advance(prefix = "", briefTime = false): Reply {
    for (const f of FIELD_ORDER) {
      if (this.booking[f] === null) {
        this.state = f;
        const [msg, options] = this.question(f, briefTime && f === "time");
        return { state: this.state, understood: true, booking: this.booking,
          message: prefix + msg, options };
      }
    }
    this.state = "confirm";
    return { state: this.state, understood: true, booking: this.booking,
      message: `${prefix}Voici le récapitulatif : ${bookingSummary(this.booking)}. Confirmez-vous cette réservation ?`,
      options: ["Oui, je confirme", "Non, modifier"] };
  }

  private question(f: Field, brief = false): [string, string[]] {
    const b = this.booking;
    switch (f) {
      case "course":
        return ["Quel cours souhaitez-vous essayer : anglais, français, espagnol ou allemand ?",
          Object.values(COURSES).map((c) => c[0])];
      case "level":
        return ["Quel est votre niveau actuel : débutant, élémentaire, intermédiaire ou avancé ?",
          Object.values(BOOKING_LEVELS).map((l) => l[0])];
      case "day":
        return ["Quel jour vous convient ? Nous sommes ouverts du lundi au samedi.",
          Object.keys(DAYS).map((d) => d.charAt(0).toUpperCase() + d.slice(1))];
      case "time": {
        const free = b.day ? this.slots(b.day) : ALL_SLOTS;
        if (brief) return ["Quelle autre heure vous convient ?",
          free.map((s) => s.replace(":", "h"))];
        return [`À quelle heure ? Créneaux libres le ${b.day ?? ""} : ${free.map((s) => s.replace(":", "h")).join(", ")}.`,
          free.map((s) => s.replace(":", "h"))];
      }
      case "name":
        return ["À quel nom dois-je réserver ?", []];
      case "phone":
        return ["Quel est votre numéro de téléphone mobile (06 ou 07…) ? Il servira uniquement à confirmer le rendez-vous.", []];
    }
  }

  private handleConfirm(norm: string, changed: Record<string, string>): Reply {
    const b = this.booking;
    if (Object.keys(changed).length > 0) {
      this.misses = 0;
      return this.advance(this.ack(changed), "time_unavailable" in changed);
    }
    if (YES.has(norm) || /\b(oui|confirme|wakha|iyeh)\b/.test(norm)) {
      this.state = "done";
      const summary = bookingSummary(b);
      return { state: this.state, understood: true, booking: b, options: [],
        message: `Parfait, c'est réservé ! ${summary.charAt(0).toUpperCase() + summary.slice(1)}. Le centre vous confirmera avec votre référence. Présentez-vous à l'accueil le ${b.day} à ${b.time?.replace(":", "h")}. À très vite !` };
    }
    if (NO.has(norm) || /\b(non|modifier|change|beddel)\b/.test(norm)) {
      return { state: this.state, understood: true, booking: b,
        message: "Pas de souci. Que souhaitez-vous modifier ? Dites par exemple « plutôt jeudi » ou « change l'heure pour 17h ».",
        options: ["Plutôt jeudi", "Changer l'heure", "Recommencer"] };
    }
    return this.miss();
  }

  private miss(custom?: string): Reply {
    this.misses++;
    let lead: string;
    if (custom) lead = custom + " ";
    else if (this.misses === 1) lead = "Pardon, je n'ai pas bien compris. ";
    else if (this.misses === 2) lead = "Je suis un assistant simple : des phrases courtes m'aident beaucoup. ";
    else lead = "Essayons autrement : vous pouvez aussi toucher une des réponses proposées, ou taper votre réponse. ";
    if (this.state === "confirm") {
      return { state: this.state, understood: false, booking: this.booking,
        message: lead + "Confirmez-vous la réservation ? Répondez oui ou non.",
        options: ["Oui, je confirme", "Non, modifier"] };
    }
    const field = (FIELD_ORDER as readonly string[]).includes(this.state)
      ? (this.state as Field) : "course";
    const [msg, options] = this.question(field);
    return { state: this.state, understood: false, booking: this.booking,
      message: lead + msg, options };
  }
}

/** Référence lisible, dérivée du contenu (comme en phase 1 : LIS-XXXXXX). */
export function makeReference(prefix: string, seed: string): string {
  let h1 = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h1 ^= seed.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193) >>> 0;
  }
  const part = h1.toString(16).toUpperCase().padStart(8, "0").slice(0, 6);
  return `${prefix}-${part}`;
}
