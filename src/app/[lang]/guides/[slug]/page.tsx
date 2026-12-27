import { translateUi } from '@/lib/ui-text';
import { pickLang } from '@/lib/pick-lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  MessageSquareQuote,
  ShieldCheck,
  Table as TableIcon,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickList, pickText } from '@/lib/i18n';
import {
  getDeviceBySlug,
  getGuideBySlug,
  getModelBySlug,
  GUIDES,
} from '@/lib/catalog';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  const params: { lang: string; slug: string }[] = [];
  for (const lang of SUPPORTED_LOCALES) {
    for (const guide of GUIDES) {
      params.push({ lang, slug: guide.slug });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) return {};
  const guide = getGuideBySlug(slug);
  if (!guide) return {};

  return buildPageMetadata({
    locale: lang,
    subpath: `/guides/${guide.slug}/`,
    title: pickText(guide.title, lang),
    description: pickText(guide.summary, lang),
    type: 'article',
    publishedTime: guide.publishedAt,
    modifiedTime: guide.updatedAt,
  });
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) notFound();
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const dict = getDictionary(lang);
  const copy = dict.guidesPage;
  const title = pickText(guide.title, lang);
  const summary = pickText(guide.summary, lang);
  const takeaways = pickList(guide.keyTakeaways, lang);

  const relatedDevices = (guide.relatedDeviceSlugs ?? [])
    .map((s) => getDeviceBySlug(s))
    .filter((d): d is NonNullable<typeof d> => Boolean(d));

  const relatedModels = (guide.relatedModelSlugs ?? [])
    .map((s) => getModelBySlug(s))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const verdictLabels: Record<
    typeof lang,
    { pros: string; cons: string; related: string }
  > = {
    en: {
      pros: 'Community Strengths (Pros)',
      cons: 'Real-World Watchouts (Cons)',
      related: 'Inspect Related Hardware & AI Models',
    },
    ko: {
      pros: '실사용자 장점 (Pros)',
      cons: '실사용 주의점·단점 (Cons)',
      related: '관련 기기 · AI 모델 바로 진단하기',
    },
    ja: {
      pros: '実ユーザーの好評点 (Pros)',
      cons: '注意点・デメリット (Cons)',
      related: '関連ハードウェア・AIモデルを診断',
    },
    'zh-cn': {
      pros: '社区玩家好评要点 (Pros)',
      cons: '真实短板与注意事项 (Cons)',
      related: '检测相关硬件与本地 AI 模型',
    },
    'zh-tw': {
      pros: '社群玩家好評優點 (Pros)',
      cons: '實測注意事項與缺點 (Cons)',
      related: '檢測相關硬體與本地 AI 模型',
    },
    vi: {
      pros: 'Ưu điểm cộng đồng đánh giá cao (Pros)',
      cons: 'Lưu ý & Hạn chế thực tế (Cons)',
      related: 'Kiểm tra phần cứng & mô hình AI liên quan',
    },
    id: {
      pros: 'Kelebihan Menurut Pengguna Nyata (Pros)',
      cons: 'Catatan & Keterbatasan Nyata (Cons)',
      related: 'Periksa Perangkat & Model AI Terkait',
    },
    th: {
      pros: 'ข้อดีจากผู้ใช้จริง (Pros)',
      cons: 'ข้อควรระวังและข้อจำกัดจริง (Cons)',
      related: 'ตรวจสเปกฮาร์ดแวร์และโมเดล AI ที่เกี่ยวข้อง',
    },
    es: {
      pros: 'Puntos Fuertes de la Comunidad (Pros)',
      cons: 'Precauciones Reales (Contras)',
      related: 'Probar Hardware y Modelos Relacionados',
    },
    hi: {
      pros: 'समुदाय के सकारात्मक अनुभव (Pros)',
      cons: 'वास्तविक सीमाएं और सावधानियां (Cons)',
      related: 'संबंधित हार्डवेयर और AI मॉडल जांचें',
    },
    ar: {
      pros: 'نقاط القوة من تجارب المستخدمين (Pros)',
      cons: 'القيود والملاحظات الواقعية (Cons)',
      related: 'فحص الأجهزة ونماذج الذكاء الاصطناعي المرتبطة',
    },
    fr: {
      pros: 'Points forts rapportés (Pros)',
      cons: 'Limites et précautions (Cons)',
      related: 'Tester le matériel et les modèles associés',
    },
    de: {
      pros: 'Praxis-Stärken laut Community (Pros)',
      cons: 'Reale Grenzen & Hinweise (Cons)',
      related: 'Zugehörige Hardware & KI-Modelle prüfen',
    },
    pt: {
      pros: 'Pontos Fortes da Comunidade (Prós)',
      cons: 'Pontos de Atenção Reais (Contras)',
      related: 'Diagnosticar Hardware e Modelos Relacionados',
    },
    it: {
      pros: 'Punti di Forza dalla Community (Pro)',
      cons: 'Limiti e Attenzioni Reali (Contro)',
      related: 'Verifica Hardware e Modelli Correlati',
    },
  };
  const labels = translateUi(lang, verdictLabels[lang]);

  const moreGuides = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 3);

  const ogImageUrl = buildCanonicalUrl(lang === 'ko' ? '/og-image-ko.png' : '/og-image.png');
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: title,
    description: summary,
    image: ogImageUrl,
    datePublished: guide.publishedAt,
    dateModified: guide.updatedAt,
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: buildCanonicalUrl('/icon.svg') },
    },
    mainEntityOfPage: buildCanonicalUrl(`/${lang}/guides/${guide.slug}/`),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: SITE_NAME,
        item: buildCanonicalUrl(`/${lang}/`),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: copy.heroTitle,
        item: buildCanonicalUrl(`/${lang}/guides/`),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: title,
        item: buildCanonicalUrl(`/${lang}/guides/${guide.slug}/`),
      },
    ],
  };

  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([articleJsonLd, breadcrumbJsonLd]) }}
      />

      <Link
        href={`/${lang}/guides/`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{copy.backToGuides}</span>
      </Link>

      <header className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-9 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            {pickText(guide.badge, lang)}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {guide.readMinutes} {copy.readTimeSuffix}
          </span>
          <span className="text-slate-400">
            {copy.updatedLabel}: {guide.updatedAt}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl dark:text-white">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          {summary}
        </p>
      </header>

      {/* Key Takeaways */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-6 dark:border-emerald-900/60 dark:bg-emerald-950/25">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{copy.keyTakeawaysTitle}</span>
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
          {takeaways.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Structured Comparison Table */}
      {guide.comparisonTable && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <TableIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{pickText(guide.comparisonTable.caption, lang)}</span>
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {pickList(guide.comparisonTable.headers, lang).map((h, i) => (
                    <th key={i} className="px-4 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {guide.comparisonTable.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="align-top hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    {pickList(row, lang).map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 ${
                          cIdx === 0
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <AdSlot slotId="guide-article-top" variant="horizontal" />

      {/* Body Sections */}
      <div className="space-y-6">
        {guide.sections.map((sec, idx) => (
          <section
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {pickText(sec.heading, lang)}
            </h2>
            <div className="mt-4 space-y-4 text-sm leading-7 text-slate-700 sm:text-base dark:text-slate-300">
              {pickList(sec.paragraphs, lang).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Real-World Community Verdict Card */}
      {guide.communityVerdict && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-6 sm:p-7 dark:border-blue-900/60 dark:bg-blue-950/25">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <MessageSquareQuote className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{pickText(guide.communityVerdict.title, lang)}</span>
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-900/50 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {labels.pros}
              </p>
              <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {pickList(guide.communityVerdict.pros, lang).map((pro, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200 bg-white p-4 dark:border-amber-900/50 dark:bg-slate-900">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {labels.cons}
              </p>
              <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                {pickList(guide.communityVerdict.cons, lang).map((con, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="mt-4 rounded-xl bg-white/90 px-4 py-3 text-sm font-semibold leading-relaxed text-slate-900 dark:bg-slate-900/90 dark:text-slate-100">
            {pickText(guide.communityVerdict.bottomLine, lang)}
          </p>
        </section>
      )}

      {/* Related Devices & Models Internal Links */}
      {(relatedDevices.length > 0 || relatedModels.length > 0) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{labels.related}</span>
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {relatedDevices.map((d) => (
              <Link
                key={d.slug}
                href={`/${lang}/device/${d.slug}/`}
                className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-200"
              >
                {d.shortName} →
              </Link>
            ))}
            {relatedModels.map((m) => (
              <Link
                key={m.slug}
                href={`/${lang}/model/${m.slug}/`}
                className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                {m.name} →
              </Link>
            ))}
            <Link
              href={`/${lang}/rankings/`}
              className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
            >
              {pickLang(lang, {
                ko: '최신 로컬+클라우드 AI 순위 →',
                en: 'Best local LLM ranking →',
                ja: 'ローカルLLMランキング →',
                es: 'Clasificación de los mejores LLM locales →',
              })}
            </Link>
            <Link
              href={`/${lang}/roi/`}
              className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-200"
            >
              {pickLang(lang, {
                ko: 'Mac Studio vs DGX Spark 계산기 →',
                en: 'Mac Studio vs DGX Spark calculator →',
                ja: 'Mac Studio vs DGX Spark 比較計算ツール →',
                es: 'Calculadora de Mac Studio vs DGX Spark →',
              })}
            </Link>
          </div>
        </section>
      )}

      {/* Scanner CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{dict.hero.title}</h2>
          <p className="mt-1 text-sm text-blue-100">{dict.hero.privacyBadge}</p>
        </div>
        <Link
          href={`/${lang}/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.tryScannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {/* More Guides Navigation */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{copy.heroTitle}</span>
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {moreGuides.map((g) => (
            <Link
              key={g.slug}
              href={`/${lang}/guides/${g.slug}/`}
              className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                {pickText(g.badge, lang)}
              </span>
              <p className="mt-1 line-clamp-2 text-sm font-bold text-slate-900 dark:text-white">
                {pickText(g.title, lang)}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <AdSlot slotId="guide-article-bottom" variant="rectangle" />
    </article>
  );
}
