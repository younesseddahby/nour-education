"use client";

/**
 * Pointage de présence : aucun élève n'est « présent » par défaut —
 * les radios ne sont cochées que si un pointage existe déjà.
 * Boutons groupés « Tous présents » / « Tous absents ».
 */
import { useState } from "react";
import { saveAttendance } from "@/app/app/actions";
import { Avatar, btnCls, btnGhostCls, cardCls, Icon, Pill } from "./ui";

export interface PresenceRow {
  id: string;
  name: string;
  /** true = présent, false = absent, null = pas encore pointé. */
  present: boolean | null;
  /** Lien WhatsApp parent/élève si absent déjà enregistré. */
  whatsappHref: string | null;
}

export function PresenceForm({ rows, sessionDate, slotId, dateLabel }: {
  rows: PresenceRow[];
  sessionDate: string;
  slotId: string;
  dateLabel: string;
}) {
  const [marks, setMarks] = useState<Record<string, boolean | null>>(
    () => Object.fromEntries(rows.map((r) => [r.id, r.present])),
  );
  const marked = rows.filter((r) => marks[r.id] !== null && marks[r.id] !== undefined).length;
  const absentCount = rows.filter((r) => marks[r.id] === false).length;

  const setAll = (value: boolean) =>
    setMarks(Object.fromEntries(rows.map((r) => [r.id, value])));

  return (
    <form action={saveAttendance} className={cardCls}>
      <input type="hidden" name="sessionDate" value={sessionDate} />
      <input type="hidden" name="slotId" value={slotId} />

      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-line pb-4">
        <button type="button" className={btnGhostCls} onClick={() => setAll(true)}>
          <Icon name="check" className="h-4 w-4 text-emerald" /> Tous présents
        </button>
        <button type="button" className={btnGhostCls} onClick={() => setAll(false)}>
          <Icon name="x" className="h-4 w-4 text-rose" /> Tous absents
        </button>
        <p className="ml-auto text-sm text-muted" aria-live="polite">
          {marked}/{rows.length} pointé(s)
          {absentCount > 0 && <> · <span className="font-semibold text-rose-deep">{absentCount} absent(s)</span></>}
        </p>
      </div>

      <ul className="divide-y divide-line">
        {rows.map((row) => {
          const value = marks[row.id] ?? null;
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <span className="flex min-w-52 flex-1 items-center gap-3">
                <Avatar name={row.name} />
                <span className="font-medium text-ink">{row.name}</span>
                {value === true && <Pill tone="emerald">Présent</Pill>}
                {value === false && <Pill tone="rose">Absent</Pill>}
                {value === null && <Pill tone="amber">À pointer</Pill>}
              </span>
              <span className="flex items-center gap-2" role="radiogroup"
                aria-label={`Présence de ${row.name}`}>
                <label className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  value === true
                    ? "border-emerald bg-emerald-soft text-emerald-deep"
                    : "border-line-strong bg-white text-ink-soft hover:border-emerald/60"}`}>
                  <input type="radio" name={`present:${row.id}`} value="1"
                    className="sr-only"
                    checked={value === true}
                    onChange={() => setMarks((m) => ({ ...m, [row.id]: true }))} />
                  <Icon name="check" className="h-4 w-4" /> Présent
                </label>
                <label className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  value === false
                    ? "border-rose bg-rose-soft text-rose-deep"
                    : "border-line-strong bg-white text-ink-soft hover:border-rose/60"}`}>
                  <input type="radio" name={`present:${row.id}`} value="0"
                    className="sr-only"
                    checked={value === false}
                    onChange={() => setMarks((m) => ({ ...m, [row.id]: false }))} />
                  <Icon name="x" className="h-4 w-4" /> Absent
                </label>
              </span>
              {row.present === false && row.whatsappHref && (
                <a href={row.whatsappHref} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-soft px-3 py-1.5 text-[13px] font-semibold text-emerald-deep transition hover:bg-emerald hover:text-white">
                  <Icon name="chat" className="h-4 w-4" />
                  Prévenir par WhatsApp
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <button className={btnCls}>
          <Icon name="clipboard" className="h-4 w-4" />
          Enregistrer la présence du {dateLabel}
        </button>
        <p className="text-xs text-muted">
          Les élèves non pointés ne sont pas enregistrés. Après
          l&apos;enregistrement, un lien WhatsApp apparaît pour chaque absent.
        </p>
      </div>
    </form>
  );
}
