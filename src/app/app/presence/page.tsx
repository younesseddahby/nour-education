import { PresenceForm, type PresenceRow } from "@/components/PresenceForm";
import {
  btnGhostCls, cardCls, Empty, Field, fmtDate, Icon, inputCls,
  KpiCard, PageTitle, pct,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import {
  absenceMessage, attendanceRate, WEEKDAYS, whatsappLink,
} from "@/lib/domain/kalima";
import type { Attendance, Student } from "@/lib/domain/types";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type StudentExtra = Student & { parentPhone?: string };
type AttendanceExtra = Attendance & { slotId?: string | null };

export default async function PresencePage({
  searchParams,
}: {
  searchParams: Promise<{ groupe?: string; date?: string; slot?: string }>;
}) {
  const { centre } = await requireUser();
  const params = await searchParams;
  const data = await getRepo().getCentreData(centre.id);
  const today = todayIso();

  const groupId = params.groupe && data.groups.some((g) => g.id === params.groupe)
    ? params.groupe : data.groups[0]?.id ?? "";
  const group = data.groups.find((g) => g.id === groupId);
  // Date jamais dans le futur.
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && params.date <= today
    ? params.date : today;

  const groupSlots = data.slots
    .filter((s) => s.groupId === groupId)
    .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const slotId = params.slot && groupSlots.some((s) => s.id === params.slot)
    ? params.slot : "";
  const slot = groupSlots.find((s) => s.id === slotId);

  const students = (data.students as StudentExtra[])
    .filter((s) => s.groupId === groupId)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Pointages existants pour cette date (et ce créneau si précisé).
  const dayRecords = (data.attendance as AttendanceExtra[])
    .filter((a) => a.sessionDate === date);
  const hasSlotInfo = dayRecords.some((a) => a.slotId);
  const existing = new Map(
    dayRecords
      .filter((a) => !slotId || !hasSlotInfo || a.slotId === slotId)
      .map((a) => [a.studentId, a.present]),
  );

  const rows: PresenceRow[] = students.map((s) => {
    const present = existing.has(s.id) ? existing.get(s.id)! : null;
    const phone = s.parentPhone || s.phone;
    return {
      id: s.id,
      name: s.name,
      present,
      whatsappHref: present === false && phone
        ? whatsappLink(phone, absenceMessage(data, s, centre.name, date))
        : null,
    };
  });
  const absentRows = rows.filter((r) => r.present === false);
  const groupRate = attendanceRate(
    data.attendance.filter((a) => students.some((s) => s.id === a.studentId)),
  );

  return (
    <div>
      <PageTitle title="Présence"
        sub="Pointez chaque séance : personne n'est « présent » par défaut, seuls les élèves pointés sont enregistrés. Admin et enseignants peuvent pointer." />

      <ul className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard icon="groups" tone="aqua" label="Groupe"
          value={group?.name ?? "—"}
          hint={`${students.length} élève(s)`} />
        <KpiCard icon="calendar" tone="royal" label="Séance"
          value={fmtDate(date)}
          hint={slot ? `${WEEKDAYS[slot.weekday]} ${slot.start}–${slot.end}` : "Créneau non précisé"} />
        <KpiCard icon="clipboard" tone="emerald" label="Assiduité du groupe"
          value={pct(groupRate)}
          hint={groupRate === null ? "Aucune séance pointée" : "Toutes séances confondues"} />
        <KpiCard icon="x" tone="rose" label="Absents (cette séance)"
          value={String(absentRows.length)}
          hint={absentRows.length > 0 ? "Liens WhatsApp ci-dessous" : "Aucun absent enregistré"} />
      </ul>

      <form className={`${cardCls} mb-6 flex flex-wrap items-end gap-3`} role="search">
        <Field label="Groupe">
          <select name="groupe" defaultValue={groupId} className={inputCls}>
            {data.groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Date de la séance">
          <input name="date" type="date" defaultValue={date} max={today}
            className={inputCls} />
        </Field>
        <Field label="Créneau"
          hint={groupSlots.length === 0 ? "Ce groupe n'a pas encore de créneau." : undefined}>
          <select name="slot" defaultValue={slotId} className={inputCls}
            disabled={groupSlots.length === 0}>
            <option value="">Séance du jour (sans créneau précis)</option>
            {groupSlots.map((s) => (
              <option key={s.id} value={s.id}>
                {WEEKDAYS[s.weekday]} {s.start}–{s.end}
              </option>
            ))}
          </select>
        </Field>
        <button className={btnGhostCls}>
          <Icon name="search" className="h-4 w-4" /> Afficher
        </button>
      </form>

      {data.groups.length === 0 ? (
        <Empty icon="groups"
          text="Aucun groupe pour l'instant : créez un groupe et ses créneaux avant de pointer la présence." />
      ) : students.length === 0 ? (
        <Empty icon="students" text="Aucun étudiant dans ce groupe." />
      ) : (
        <>
          <PresenceForm
            key={`${groupId}-${date}-${slotId}`}
            rows={rows}
            sessionDate={date}
            slotId={slotId}
            dateLabel={fmtDate(date)}
          />
          {absentRows.some((r) => r.whatsappHref) && (
            <section className="mt-5 rounded-2xl border border-emerald/30 bg-emerald-soft p-5"
              aria-label="Prévenir les parents des absents">
              <h2 className="flex items-center gap-2 font-bold tracking-tight text-emerald-deep">
                <Icon name="chat" className="h-5 w-5" />
                Prévenir les parents des absents
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                Message d&apos;absence préparé pour chaque élève absent de
                cette séance — il ne reste qu&apos;à l&apos;envoyer.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {absentRows.filter((r) => r.whatsappHref).map((r) => (
                  <li key={r.id}>
                    <a href={r.whatsappHref!} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-emerald-deep transition hover:bg-emerald hover:text-white">
                      <Icon name="chat" className="h-4 w-4" /> {r.name}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
