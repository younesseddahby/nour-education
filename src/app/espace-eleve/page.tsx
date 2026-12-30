import {
  cardCls, Empty, fmtDate, fmtDH, Icon, LangToggle, PageTitle, Pill,
  SectionTitle, tableWrapCls, tdCls, thCls, toneFor,
} from "@/components/ui";
import { getRepo } from "@/lib/db";
import { todayIso } from "@/lib/db/repository";
import { paymentStatus, WEEKDAYS } from "@/lib/domain/kalima";
import type { Payment } from "@/lib/domain/types";
import { requireStudent } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * Espace élève : uniquement les données de l'élève connecté
 * (groupe, séances, présence, paiements), filtrées côté serveur
 * par centre + studentId. Aucun accès au back-office.
 * Français ou arabe (?lang=ar, dir=rtl) ; noms inchangés.
 */

const WEEKDAYS_AR = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"];

const STR = {
  fr: {
    title: (name: string) => `Bonjour ${name}`,
    demo: "centre fictif de démonstration",
    notFound: "Votre fiche élève est introuvable. Contactez votre centre.",
    nextSession: "Prochaine séance",
    today: "Aujourd'hui",
    tomorrow: "Demain",
    inDays: (n: number) => `Dans ${n} jours`,
    noSession: "Horaires à confirmer par le centre.",
    myGroup: "Mon groupe",
    level: "niveau",
    teacher: "Enseignant",
    teacherTbc: "À confirmer",
    room: "Salle",
    enrolledOn: "Inscrit le",
    noGroup: "Groupe pas encore attribué — le centre vous le confirmera.",
    mySessions: "Mes séances",
    myAttendance: "Ma présence",
    attendanceLine: (p: number, a: number, total: number) =>
      `${p} présence(s) · ${a} absence(s) sur ${total} séance(s) pointée(s).`,
    attendanceNone: "Aucune séance pointée pour l'instant.",
    history: "Historique de présence",
    present: "Présent",
    absent: "Absent",
    payments: "Mes paiements",
    nothingDue: "Rien à payer pour l'instant. Merci !",
    dueLine: (amount: string, n: number) =>
      `Reste à payer : ${amount} (${n} échéance(s) ouverte(s)).`,
    partialNote: "Les paiements partiels sont déjà déduits du reste à payer.",
    colLabel: "Libellé",
    colAmount: "Montant",
    colPaid: "Payé",
    colBalance: "Reste",
    colDue: "Échéance",
    colStatus: "Statut",
    payment: "Paiement",
    paidOn: (d: string) => `Payé le ${d}`,
    status: { "payé": "Payé", "partiel": "Partiel", "en attente": "À payer", "en retard": "En retard" } as Record<string, string>,
  },
  ar: {
    title: (name: string) => `مرحباً ${name}`,
    demo: "مركز تجريبي — بيانات وهمية",
    notFound: "لم يتم العثور على ملفّك. اتصل بمركزك.",
    nextSession: "الحصة القادمة",
    today: "اليوم",
    tomorrow: "غداً",
    inDays: (n: number) => `بعد ${n} أيام`,
    noSession: "الأوقات قيد التأكيد من طرف المركز.",
    myGroup: "مجموعتي",
    level: "المستوى",
    teacher: "الأستاذ",
    teacherTbc: "قيد التأكيد",
    room: "القاعة",
    enrolledOn: "مسجّل منذ",
    noGroup: "لم تُسند إليك مجموعة بعد — سيؤكدها المركز.",
    mySessions: "حصصي",
    myAttendance: "حضوري",
    attendanceLine: (p: number, a: number, total: number) =>
      `${p} حضور · ${a} غياب من أصل ${total} حصة مسجّلة.`,
    attendanceNone: "لا توجد حصة مسجّلة بعد.",
    history: "سجلّ الحضور",
    present: "حاضر",
    absent: "غائب",
    payments: "أداءاتي",
    nothingDue: "لا شيء للأداء حالياً. شكراً!",
    dueLine: (amount: string, n: number) =>
      `المبلغ المتبقّي: ${amount} (${n} استحقاق مفتوح).`,
    partialNote: "الأداءات الجزئية مخصومة أصلاً من المبلغ المتبقّي.",
    colLabel: "البيان",
    colAmount: "المبلغ",
    colPaid: "المؤدّى",
    colBalance: "المتبقّي",
    colDue: "الاستحقاق",
    colStatus: "الحالة",
    payment: "أداء",
    paidOn: (d: string) => `أُدّي في ${d}`,
    status: { "payé": "مؤدّى", "partiel": "جزئي", "en attente": "للأداء", "en retard": "متأخّر" } as Record<string, string>,
  },
};

export default async function EspaceElevePage({
  searchParams,
}: { searchParams: Promise<{ lang?: string }> }) {
  const { user, centre } = await requireStudent();
  const { lang: raw } = await searchParams;
  const ar = raw === "ar";
  const t = ar ? STR.ar : STR.fr;
  const weekdays = ar ? WEEKDAYS_AR : WEEKDAYS;
  const space = await getRepo().getStudentSpace(centre.id, user.studentId!);

  const toggle = (
    <LangToggle frHref="/espace-eleve" arHref="/espace-eleve?lang=ar"
      lang={ar ? "ar" : "fr"} />
  );

  if (!space) {
    return (
      <div {...(ar ? { dir: "rtl" as const, lang: "ar" } : {})}>
        <PageTitle title={t.myGroup} sub={centre.name} action={toggle} />
        <Empty icon="user" text={t.notFound} />
      </div>
    );
  }

  const { student, group, teacher, slots, attendance, payments } = space;
  const today = todayIso();
  const sortedSlots = [...slots].sort(
    (a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
  const sortedAttendance = [...attendance].sort(
    (a, b) => b.sessionDate.localeCompare(a.sessionDate));
  const absences = attendance.filter((a) => !a.present).length;

  // Prochaine séance : plus petit délai (jours), heure de début prise en compte.
  const now = new Date();
  const todayIdx = (now.getDay() + 6) % 7;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const next = sortedSlots
    .map((s) => {
      const [h, m] = s.start.split(":").map(Number);
      let delta = (s.weekday - todayIdx + 7) % 7;
      if (delta === 0 && h * 60 + m <= nowMinutes) delta = 7;
      return { slot: s, delta };
    })
    .sort((a, b) => a.delta - b.delta || a.slot.start.localeCompare(b.slot.start))[0];

  type PaymentExtra = Payment & { amountPaid?: number };
  const amountPaidOf = (p: PaymentExtra) =>
    p.amountPaid ?? (p.paidOn ? p.amount : 0);
  const balanceOf = (p: PaymentExtra) => Math.max(0, p.amount - amountPaidOf(p));
  const sortedPayments = [...(payments as PaymentExtra[])]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const open = sortedPayments.filter((p) => balanceOf(p) > 0);
  const dueTotal = open.reduce((sum, p) => sum + balanceOf(p), 0);
  const hasPartial = sortedPayments.some(
    (p) => !p.paidOn && amountPaidOf(p) > 0,
  );

  return (
    <div className="space-y-6" {...(ar ? { dir: "rtl" as const, lang: "ar" } : {})}>
      <PageTitle
        title={t.title(student.name)}
        sub={`${centre.name}${centre.isDemo ? ` · ${t.demo}` : ""}`}
        action={toggle}
      />

      {/* Prochaine séance mise en avant */}
      <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-royal p-6 text-white"
        aria-label={t.nextSession}>
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
          <Icon name="calendar" className="h-6 w-6" />
        </span>
        <div className="min-w-52 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/75">
            {t.nextSession}
          </p>
          {next ? (
            <p className="mt-1 text-xl font-bold tracking-tight">
              {weekdays[next.slot.weekday]} · {next.slot.start}–{next.slot.end}
              {group && <span className="font-medium text-white/85"> · {group.name}</span>}
            </p>
          ) : (
            <p className="mt-1 text-lg font-semibold">{t.noSession}</p>
          )}
        </div>
        {next && (
          <span className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-royal-deep">
            {next.delta === 0 ? t.today : next.delta === 1 ? t.tomorrow : t.inDays(next.delta)}
          </span>
        )}
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        <article className={cardCls}>
          <SectionTitle icon="groups" tone="aqua">{t.myGroup}</SectionTitle>
          {group ? (
            <div className="space-y-2.5 text-sm">
              <p className="flex flex-wrap gap-1.5">
                <Pill tone={toneFor(group.language)}>{group.language}</Pill>
                <Pill tone="violet">{t.level} {group.level}</Pill>
              </p>
              <p className="text-base font-bold tracking-tight text-ink">{group.name}</p>
              <ul className="space-y-1 text-ink-soft">
                <li>{t.teacher} : <strong className="text-ink">{teacher?.name ?? t.teacherTbc}</strong></li>
                {group.room && <li>{t.room} : {group.room}</li>}
                <li>{t.enrolledOn} {fmtDate(student.enrolledOn)}</li>
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted">{t.noGroup}</p>
          )}
        </article>

        <article className={cardCls}>
          <SectionTitle icon="clock" tone="royal">{t.mySessions}</SectionTitle>
          {sortedSlots.length === 0 ? (
            <p className="text-sm text-muted">{t.noSession}</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {sortedSlots.map((s) => (
                <li key={s.id}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 ${
                    next && s.id === next.slot.id
                      ? "bg-royal-soft font-semibold text-royal-deep"
                      : "bg-paper text-ink-soft"}`}>
                  <span>{weekdays[s.weekday]}</span>
                  <span>{s.start}–{s.end}</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className={cardCls}>
          <SectionTitle icon="clipboard" tone="emerald">{t.myAttendance}</SectionTitle>
          {attendance.length === 0 ? (
            <p className="text-sm text-muted">{t.attendanceNone}</p>
          ) : (
            <>
              <p className="text-3xl font-black tracking-tight text-ink">
                {Math.round(((attendance.length - absences) / attendance.length) * 100)} %
              </p>
              <p className="mt-1.5 text-sm text-muted">
                {t.attendanceLine(attendance.length - absences, absences, attendance.length)}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-deep"
                role="img" aria-label={t.attendanceLine(attendance.length - absences, absences, attendance.length)}>
                <div className="h-full rounded-full bg-emerald"
                  style={{ width: `${((attendance.length - absences) / attendance.length) * 100}%` }} />
              </div>
            </>
          )}
        </article>
      </section>

      <section className={cardCls} aria-labelledby="presence">
        <SectionTitle icon="check" tone="emerald">{t.history}</SectionTitle>
        <h2 id="presence" className="sr-only">{t.history}</h2>
        {sortedAttendance.length === 0 ? (
          <p className="text-sm text-muted">{t.attendanceNone}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {sortedAttendance.map((a) => (
              <li key={a.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm">
                <span className="font-medium text-ink">{fmtDate(a.sessionDate)}</span>
                <Pill tone={a.present ? "emerald" : "rose"}>
                  {a.present ? t.present : t.absent}
                </Pill>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="paiements">
        <div className={tableWrapCls}>
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-soft text-emerald">
              <Icon name="wallet" className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-52 flex-1">
              <h2 id="paiements" className="font-bold tracking-tight text-ink">
                {t.payments}
              </h2>
              <p className="text-sm text-muted">
                {open.length === 0
                  ? t.nothingDue
                  : t.dueLine(fmtDH(dueTotal), open.length)}
                {hasPartial && <> {t.partialNote}</>}
              </p>
            </div>
            {open.length > 0
              ? <Pill tone="amber">{fmtDH(dueTotal)}</Pill>
              : <Pill tone="emerald">{t.status["payé"]}</Pill>}
          </div>
          {sortedPayments.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line bg-paper">
                  <tr>
                    <th className={thCls}>{t.colLabel}</th>
                    <th className={thCls}>{t.colAmount}</th>
                    <th className={thCls}>{t.colPaid}</th>
                    <th className={thCls}>{t.colBalance}</th>
                    <th className={thCls}>{t.colDue}</th>
                    <th className={thCls}>{t.colStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sortedPayments.map((p) => {
                    const st: string = paymentStatus(p, today);
                    const paid = amountPaidOf(p);
                    const balance = balanceOf(p);
                    return (
                      <tr key={p.id}>
                        <td className={`${tdCls} font-medium text-ink`}>
                          {p.label || t.payment}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>{fmtDH(p.amount)}</td>
                        <td className={`${tdCls} whitespace-nowrap text-emerald-deep`}>
                          {paid > 0 ? fmtDH(paid) : "—"}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap font-semibold ${balance > 0 ? "text-warn" : "text-muted"}`}>
                          {balance > 0 ? fmtDH(balance) : "—"}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap text-ink-soft`}>
                          {fmtDate(p.dueDate)}
                        </td>
                        <td className={tdCls}>
                          <Pill tone={
                            st === "payé" ? "emerald"
                            : st === "partiel" ? "royal"
                            : st === "en retard" ? "rose" : "amber"}>
                            {p.paidOn ? t.paidOn(fmtDate(p.paidOn)) : (t.status[st] ?? st)}
                          </Pill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
