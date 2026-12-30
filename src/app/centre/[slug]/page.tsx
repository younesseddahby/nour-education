import Link from "next/link";
import { notFound } from "next/navigation";
import {
  btnCls, btnGhostCls, CapacityBar, cardCls, Empty, fmtDH, Icon,
  LangToggle, Pill, toneFor, type IconName, type Tone,
} from "@/components/ui";
import { ensureDemo, getRepo } from "@/lib/db";
import { WEEKDAYS } from "@/lib/domain/kalima";
import type { Group } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

/**
 * Vitrine publique d'un centre, en français ou en arabe (?lang=ar, dir=rtl).
 * Les noms du centre et des groupes restent tels quels dans les deux langues.
 */

const WEEKDAYS_AR = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"];

const STR = {
  fr: {
    demo: "Centre fictif de démonstration — données inventées",
    test: "Passer le test de niveau (gratuit)",
    book: "Réserver une séance d'essai — à la voix",
    enrol: "Demande d'inscription",
    trust: [
      ["Sans compte", "Test, réservation et inscription sans créer de compte."],
      ["Réponse du centre", "Votre demande arrive directement dans son espace privé."],
      ["Aucun paiement en ligne", "Rien n'est encaissé sur cette page."],
    ] as [string, string][],
    groups: "Nos groupes",
    groupsSub: "Niveaux, horaires et places restantes, mis à jour par le centre.",
    noGroups: "Les groupes seront annoncés bientôt. Laissez une demande d'inscription, le centre vous recontactera.",
    level: "niveau",
    scheduleTbc: "Horaires à confirmer",
    perMonth: "/ mois",
    feeTbc: "Tarif communiqué par le centre",
    places: (e: number, c: number) => e >= c ? "Groupe complet" : c - e <= 3 ? "Dernières places" : "Places disponibles",
    cards: [
      {
        icon: "compass" as IconName, tone: "violet" as Tone, solid: "bg-violet",
        title: "Orientation & test de niveau",
        text: "Mathématiques, français, physique-chimie ou anglais : 8 questions adaptées, correction expliquée et programme recommandé avec ses raisons. Le centre reçoit votre résultat et vous recontacte.",
        cta: "Commencer le test", href: "test",
      },
      {
        icon: "mic" as IconName, tone: "aqua" as Tone, solid: "bg-aqua",
        title: "Réservation à la voix",
        text: "Dites simplement « je veux un cours d'anglais jeudi à 14h ». Sawtna comprend, corrige avec vous et transmet la demande au centre. Repli texte toujours disponible.",
        cta: "Réserver ma séance d'essai", href: "reservation",
      },
      {
        icon: "send" as IconName, tone: "royal" as Tone, solid: "bg-royal",
        title: "Inscrire un élève",
        text: "Envoyez une demande d'inscription en une minute : le centre vous recontacte, confirme le groupe et crée le compte élève pour suivre séances, présence et paiements.",
        cta: "Demande d'inscription", href: "demande-inscription",
      },
    ],
  },
  ar: {
    demo: "مركز تجريبي — بيانات وهمية للعرض",
    test: "اجتياز اختبار المستوى (مجاني)",
    book: "حجز حصة تجريبية — بالصوت",
    enrol: "طلب التسجيل",
    trust: [
      ["بدون حساب", "الاختبار والحجز والتسجيل بدون إنشاء حساب."],
      ["ردّ من المركز", "يصل طلبك مباشرة إلى فضائه الخاص."],
      ["بدون أداء عبر الإنترنت", "لا يتم تحصيل أي مبلغ في هذه الصفحة."],
    ] as [string, string][],
    groups: "مجموعاتنا",
    groupsSub: "المستويات والأوقات والمقاعد المتبقية، محدّثة من طرف المركز.",
    noGroups: "سيتم الإعلان عن المجموعات قريباً. اترك طلب تسجيل وسيتواصل معك المركز.",
    level: "المستوى",
    scheduleTbc: "الأوقات قيد التأكيد",
    perMonth: "/ شهر",
    feeTbc: "الثمن يحدّده المركز",
    places: (e: number, c: number) => e >= c ? "المجموعة مكتملة" : c - e <= 3 ? "أماكن أخيرة" : "أماكن متاحة",
    cards: [
      {
        icon: "compass" as IconName, tone: "violet" as Tone, solid: "bg-violet",
        title: "التوجيه واختبار المستوى",
        text: "رياضيات، فرنسية، فيزياء-كيمياء أو إنجليزية: 8 أسئلة ملائمة، تصحيح مشروح وبرنامج مقترح مع أسبابه. يتوصل المركز بنتيجتك ويتواصل معك.",
        cta: "ابدأ الاختبار", href: "test",
      },
      {
        icon: "mic" as IconName, tone: "aqua" as Tone, solid: "bg-aqua",
        title: "الحجز بالصوت",
        text: "قل ببساطة «أريد حصة إنجليزية يوم الخميس على الساعة 14». يفهمك Sawtna، يصحّح معك ويرسل الطلب إلى المركز. الكتابة متاحة دائماً كبديل.",
        cta: "احجز حصتي التجريبية", href: "reservation",
      },
      {
        icon: "send" as IconName, tone: "royal" as Tone, solid: "bg-royal",
        title: "تسجيل تلميذ",
        text: "أرسل طلب التسجيل في دقيقة: يتواصل معك المركز، يؤكد المجموعة وينشئ حساب التلميذ لتتبّع الحصص والحضور والأداءات.",
        cta: "طلب التسجيل", href: "demande-inscription",
      },
    ],
  },
};

export default async function CentrePage({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  await ensureDemo();
  const { slug } = await params;
  const { lang: raw } = await searchParams;
  const ar = raw === "ar";
  const t = ar ? STR.ar : STR.fr;
  const weekdays = ar ? WEEKDAYS_AR : WEEKDAYS;
  const repo = getRepo();
  const centre = await repo.findCentreBySlug(slug);
  if (!centre) notFound();
  const data = await repo.getCentreData(centre.id);

  return (
    <div className="space-y-12" {...(ar ? { dir: "rtl" as const, lang: "ar" } : {})}>
      {/* ---------- En-tête du centre ---------- */}
      <section className="card overflow-hidden rounded-3xl">
        <div className="h-2 bg-royal" aria-hidden="true" />
        <div className="p-7 sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-royal text-xl font-black text-white"
                aria-hidden="true">
                {centre.name.trim().slice(0, 1).toUpperCase()}
              </span>
              <div>
                <h1 className="text-3xl font-black tracking-tight text-ink sm:text-4xl">
                  {centre.name}
                </h1>
                {centre.city && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-muted">
                    <Icon name="pin" className="h-4 w-4 text-rose" /> {centre.city}
                  </p>
                )}
              </div>
            </div>
            <LangToggle frHref={`/centre/${slug}`} arHref={`/centre/${slug}?lang=ar`}
              lang={ar ? "ar" : "fr"} />
          </div>

          {centre.isDemo && (
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-xs font-bold text-warn">
              <Icon name="alert" className="h-3.5 w-3.5" /> {t.demo}
            </p>
          )}
          {centre.description && (
            <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">
              {centre.description}
            </p>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/centre/${slug}/test`} className={`${btnCls} px-6 py-3`}>
              <Icon name="compass" className="h-4 w-4" /> {t.test}
            </Link>
            <Link href={`/centre/${slug}/reservation`} className={`${btnGhostCls} px-6 py-3`}>
              <Icon name="mic" className="h-4 w-4 text-aqua" /> {t.book}
            </Link>
            <Link href={`/centre/${slug}/demande-inscription`} className={`${btnGhostCls} px-6 py-3`}>
              <Icon name="send" className="h-4 w-4 text-royal" /> {t.enrol}
            </Link>
          </div>
        </div>
        <ul className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
          {t.trust.map(([title, text], i) => (
            <li key={title} className="flex items-start gap-3 bg-paper px-6 py-4">
              <Icon name={(["user", "send", "shield"] as IconName[])[i]}
                className={`mt-0.5 h-5 w-5 shrink-0 ${
                  i === 0 ? "text-royal" : i === 1 ? "text-aqua" : "text-emerald"}`} />
              <span className="text-sm">
                <strong className="block text-ink">{title}</strong>
                <span className="text-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- Groupes ---------- */}
      <section aria-labelledby="groupes">
        <h2 id="groupes" className="text-2xl font-black tracking-tight text-ink">
          {t.groups}
        </h2>
        <p className="mt-1 text-sm text-muted">{t.groupsSub}</p>
        {data.groups.length === 0 ? (
          <div className="mt-5">
            <Empty icon="groups" text={t.noGroups} />
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.groups.map((g: Group) => {
              const enrolled = data.students.filter((s) => s.groupId === g.id).length;
              const slots = data.slots
                .filter((s) => s.groupId === g.id)
                .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
              const fee = (g as Group & { monthlyFee?: number | null }).monthlyFee;
              return (
                <li key={g.id} className={`${cardCls} flex flex-col`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Pill tone={toneFor(g.language)}>{g.language}</Pill>
                    <Pill tone="violet">{t.level} {g.level}</Pill>
                  </div>
                  <h3 className="mt-3 text-lg font-bold tracking-tight text-ink">{g.name}</h3>
                  <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted">
                    <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0" />
                    {slots.length > 0
                      ? slots.map((s) => `${weekdays[s.weekday]} ${s.start}–${s.end}`).join(" · ")
                      : t.scheduleTbc}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-ink">
                    {fee !== null && fee !== undefined && fee > 0
                      ? <>{fmtDH(fee)} <span className="font-normal text-muted">{t.perMonth}</span></>
                      : <span className="font-normal text-muted">{t.feeTbc}</span>}
                  </p>
                  <div className="mt-4 border-t border-line pt-3.5">
                    <CapacityBar enrolled={enrolled} capacity={g.capacity} hideCounts
                      label={t.places(enrolled, g.capacity)} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------- Trois portes d'entrée ---------- */}
      <section className="grid gap-5 md:grid-cols-3" aria-label={ar ? "خدمات المركز" : "Services du centre"}>
        {t.cards.map((c) => (
          <article key={c.href} className={`${cardCls} flex flex-col`}>
            <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white ${c.solid}`}>
              <Icon name={c.icon} />
            </span>
            <h2 className="mt-4 text-lg font-bold tracking-tight text-ink">{c.title}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{c.text}</p>
            <Link href={`/centre/${slug}/${c.href}`}
              className="mt-4 inline-flex items-center gap-1.5 font-semibold text-royal hover:text-royal-deep hover:underline">
              {c.cta}
              <Icon name="arrow" className={`h-4 w-4 ${ar ? "rotate-180" : ""}`} />
            </Link>
          </article>
        ))}
      </section>
    </div>
  );
}
