import Link from "next/link";
import {
  btnCls, btnGhostCls, cardCls, Icon, LangToggle, Pill,
  type IconName, type Tone,
} from "@/components/ui";

/**
 * Page d'accueil. Le héros est disponible en arabe (?lang=ar, dir=rtl) ;
 * le reste de la page reste en français pour l'instant.
 */

const MODULES: {
  name: string; tagline: string; icon: IconName; tone: Tone;
  solid: string; text: string; points: string[];
}[] = [
  {
    name: "Manara",
    tagline: "Orientation & test de niveau",
    icon: "compass", tone: "violet", solid: "bg-violet",
    text: "8 questions adaptées à la matière et au niveau (banque de 50), score pondéré, correction expliquée et recommandation de programme avec ses raisons, règle par règle.",
    points: ["Sans compte pour les parents", "Chaque test crée une demande qualifiée", "Correction expliquée, pas juste une note"],
  },
  {
    name: "Sawtna",
    tagline: "Réservation vocale",
    icon: "mic", tone: "aqua", solid: "bg-aqua",
    text: "« Je veux un cours d'anglais jeudi à 14h » : une phrase remplit plusieurs champs, corrections à tout moment, repli texte si le micro n'est pas disponible.",
    points: ["Français et darija translittérée", "Chaque champ reste corrigeable", "La demande arrive dans le back-office"],
  },
  {
    name: "Kalima",
    tagline: "Back-office du centre",
    icon: "dashboard", tone: "royal", solid: "bg-royal",
    text: "Étudiants, enseignants, groupes A1–C1, emploi du temps, présence, paiements suivis en dirhams et alertes calculées : groupes presque pleins, absences, retards, conflits.",
    points: ["Conversion demande → élève en un clic", "Relances WhatsApp préparées", "Reçus imprimables, exports CSV"],
  },
];

const STEPS = [
  {
    title: "Le parent découvre votre vitrine",
    text: "Chaque centre a sa page publique : groupes, horaires, places disponibles — et trois portes d'entrée sans compte.",
  },
  {
    title: "Il passe le test ou réserve à la voix",
    text: "Résultat expliqué et programme recommandé, ou séance d'essai réservée en une phrase. La demande est qualifiée dès l'arrivée.",
  },
  {
    title: "Vous contactez, puis inscrivez en un clic",
    text: "Relance WhatsApp préparée, conversion en élève dans le bon groupe, compte élève créé si vous le souhaitez.",
  },
  {
    title: "Le quotidien prend le relais",
    text: "Présence pointée par séance, paiements suivis (partiels compris), alertes calculées et espace élève en français ou en arabe.",
  },
];

const FAQ: [string, string][] = [
  ["Mes données sont-elles visibles par les autres centres ?", "Non. Chaque centre inscrit a son espace privé et ses données isolées : les centres et leurs élèves ne sont jamais listés publiquement, et un admin ne voit jamais les données d'un autre centre."],
  ["Faut-il un compte pour passer le test de niveau ?", "Non. Un parent ou un élève passe le test ou réserve une séance d'essai sans compte ; la demande qualifiée arrive ensuite dans le back-office du centre concerné."],
  ["La réservation vocale remplace-t-elle le clavier ?", "Non, elle le complète : une phrase remplit les champs, chaque champ reste corrigeable, et le repli texte est complet si le micro n'est pas disponible."],
  ["Combien ça coûte ?", "Rien : c'est un projet étudiant gratuit, sans offre commerciale. Aucun prix, aucun paiement demandé sur ce site et rien n'y est vendu. Vous pouvez créer un centre pour découvrir la plateforme ; le code source est public sous licence MIT (lien GitHub en pied de page)."],
];

export default async function HomePage({
  searchParams,
}: { searchParams: Promise<{ lang?: string }> }) {
  const { lang: raw } = await searchParams;
  const ar = raw === "ar";

  return (
    <div className="space-y-16">
      {/* ---------- Héros ---------- */}
      <section className="grid items-center gap-10 pt-4 lg:grid-cols-[1.25fr_1fr]"
        {...(ar ? { dir: "rtl" as const, lang: "ar" } : {})}>
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Pill tone="royal">
              <Icon name="building" className="h-3.5 w-3.5" />
              {ar ? "منصة مراكز التعليم" : "Plateforme pour centres d'enseignement"}
            </Pill>
            <LangToggle frHref="/" arHref="/?lang=ar" lang={ar ? "ar" : "fr"} />
          </div>
          <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight text-ink sm:text-5xl">
            {ar ? (
              <>مركز تعليم يجيب ويوجّه وينظّم — <span className="text-royal">في منصة واحدة</span>.</>
            ) : (
              <>Le centre d&apos;enseignement qui répond, oriente et s&apos;organise —{" "}
              <span className="text-royal">dans une seule plateforme</span>.</>
            )}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">
            {ar
              ? "واجهة عمومية لكل مركز، اختبار مستوى مع شرح، حجز صوتي وتسيير كامل: الطلبات، التلاميذ، الحضور والأداءات. بيانات كل مركز معزولة تماماً عن المراكز الأخرى."
              : "Vitrine publique par centre, test de niveau expliqué, réservation vocale en français (darija translittérée comprise) et gestion complète. Chaque centre inscrit a ses données isolées : un admin ne voit jamais les données d'un autre centre."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/inscription" className={`${btnCls} px-7 py-3 text-base`}>
              {ar ? "أنشئ مركزي" : "Créer mon centre"}
              <Icon name="arrow" className={`h-4 w-4 ${ar ? "rotate-180" : ""}`} />
            </Link>
            <Link href="/connexion" className={`${btnGhostCls} px-7 py-3 text-base`}>
              {ar ? "تسجيل الدخول" : "Se connecter"}
            </Link>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {(ar
              ? ["مشروع طلابي مجاني", "بدون بطاقة بنكية", "بيانات معزولة لكل مركز"]
              : ["Projet étudiant gratuit", "Sans carte bancaire", "Données isolées par centre"]
            ).map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Icon name="check" className="h-4 w-4 text-emerald" /> {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Aperçu des trois modules (illustration de l'interface, pas de données réelles) */}
        <div className="space-y-3" aria-label={ar ? "الوحدات الثلاث" : "Les trois modules"}>
          {MODULES.map((m) => (
            <article key={m.name} className={`${cardCls} flex items-start gap-4`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${m.solid}`}>
                <Icon name={m.icon} />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-bold tracking-tight text-ink">
                  {m.name}
                  <Pill tone={m.tone}>{m.tagline}</Pill>
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{m.points[0]} · {m.points[1].toLowerCase()}.</p>
              </div>
            </article>
          ))}
          <p className="px-1 text-xs text-muted">
            {ar
              ? "المراكز المسجلة وبياناتها لا تظهر للعموم: لكل مركز فضاؤه الخاص."
              : "Les centres inscrits et leurs données ne sont pas listés publiquement : chaque centre garde son espace privé."}
          </p>
        </div>
      </section>

      {/* ---------- Confiance ---------- */}
      <section className="grid gap-4 rounded-3xl border border-line bg-white p-6 sm:grid-cols-3 sm:p-8"
        aria-label="Garanties">
        {([
          ["shield", "emerald", "Données isolées", "Un centre ne voit jamais les élèves, demandes ou paiements d'un autre centre. Aucune liste publique de centres."],
          ["students", "royal", "Sans compte pour les parents", "Test de niveau, réservation vocale et demande d'inscription se font sans inscription — moins de friction, plus de demandes."],
          ["wallet", "violet", "Aucun encaissement en ligne", "Les paiements sont suivis (montants saisis par le centre, en dirhams) : rien n'est vendu ni encaissé sur la plateforme."],
        ] as [IconName, Tone, string, string][]).map(([icon, tone, title, text]) => (
          <article key={title} className="flex items-start gap-3.5">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              tone === "emerald" ? "bg-emerald-soft text-emerald"
              : tone === "violet" ? "bg-violet-soft text-violet"
              : "bg-royal-soft text-royal"}`}>
              <Icon name={icon} className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-bold tracking-tight text-ink">{title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </article>
        ))}
      </section>

      {/* ---------- Modules ---------- */}
      <section id="modules" aria-labelledby="modules-title" className="scroll-mt-24">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-royal">Fonctionnalités</p>
        <h2 id="modules-title" className="mt-2 text-3xl font-black tracking-tight text-ink">
          Trois modules, une base partagée
        </h2>
        <p className="mt-2 max-w-2xl text-ink-soft">
          Chaque module a sa couleur et son rôle : orienter, recevoir,
          organiser. Ils partagent les mêmes données, sans ressaisie.
        </p>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {MODULES.map((m) => (
            <article key={m.name} className={`${cardCls} flex flex-col`}>
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${m.solid}`}>
                <Icon name={m.icon} className="h-6 w-6" />
              </span>
              <h3 className="mt-4 text-xl font-bold tracking-tight text-ink">{m.name}</h3>
              <p className="text-sm font-semibold text-muted">{m.tagline}</p>
              <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-soft">{m.text}</p>
              <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm text-ink-soft">
                {m.points.map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald" /> {p}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- Parcours ---------- */}
      <section id="parcours" aria-labelledby="parcours-title" className="scroll-mt-24">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-royal">Comment ça marche</p>
        <h2 id="parcours-title" className="mt-2 text-3xl font-black tracking-tight text-ink">
          De la vitrine à la salle de cours
        </h2>
        <ol className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className={cardCls}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm font-black text-white">
                {i + 1}
              </span>
              <h3 className="mt-3.5 font-bold tracking-tight text-ink">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- FAQ ---------- */}
      <section aria-labelledby="faq-title" className="scroll-mt-24">
        <h2 id="faq-title" className="text-3xl font-black tracking-tight text-ink">
          Questions fréquentes
        </h2>
        <div className="mt-6 space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card group rounded-2xl px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {q}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper-deep text-ink-soft transition group-open:rotate-45">
                  <Icon name="plus" className="h-4 w-4" />
                </span>
              </summary>
              <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-ink-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- CTA final ---------- */}
      <section className="rounded-3xl bg-ink p-8 text-center text-white sm:p-12"
        aria-labelledby="cta-final">
        <h2 id="cta-final" className="text-3xl font-black tracking-tight">
          Prêt à organiser votre centre ?
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/80">
          Créez votre centre, invitez vos enseignants, recevez vos premières
          demandes qualifiées. Projet étudiant gratuit, sans carte
          bancaire — vos données restent privées.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/inscription"
            className="inline-flex items-center gap-2 rounded-xl bg-royal px-7 py-3 font-semibold text-white transition hover:bg-royal-deep">
            Créer mon centre <Icon name="arrow" className="h-4 w-4" />
          </Link>
          <Link href="/connexion"
            className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-7 py-3 font-semibold text-white transition hover:bg-white/10">
            Se connecter
          </Link>
        </div>
      </section>
    </div>
  );
}
