import { translateUi } from '@/lib/ui-text';
import { pickLang } from '@/lib/pick-lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  Calculator,
  ChevronDown,
  HelpCircle,
  RefreshCw,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { localizeForClient } from '@/lib/localize';
import {
  CLOUD_AI_CATALOG,
  DEVICES,
  HARDWARE_ROI_CATALOG,
  LOCAL_MODELS,
} from '@/lib/catalog';
import { getRoiPresets, getRoiUiCopy } from '@/lib/roi-data';
import { HardwareRoiCalculator } from '@/components/roi/HardwareRoiCalculator';
import { SocialShareBar } from '@/components/SocialShareBar';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};
  const copy = translateUi(lang, getRoiUiCopy(lang));
  return buildPageMetadata({
    locale: lang,
    subpath: '/roi/',
    title: copy.metaTitle,
    description: copy.metaDescription,
  });
}

export default async function HardwareRoiPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = translateUi(lang, getRoiUiCopy(lang));

  const webAppJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: `${SITE_NAME} — ${copy.heroTitle}`,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web',
    url: buildCanonicalUrl(`/${lang}/roi/`),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    description: copy.metaDescription,
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: copy.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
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
        name: copy.navLabel,
        item: buildCanonicalUrl(`/${lang}/roi/`),
      },
    ],
  };

  const headToHeadRows = [
        {
          machine: 'Mac Studio M5 Max (128GB)',
          href: `/${lang}/device/mac-studio-m5-max-128gb/`,
          bandwidth: '614 GB/s',
          safeMem: '~89.6 GB (70%)',
          watts: '95W / 12W',
          price: pickLang(lang, {
            ko: '$5,099 (~₩874만, 추정)',
            en: '$5,099',
            ja: '$5,099',
            es: '$5,099',
          }),
          fit: pickLang(lang, {
            ko: '70B~120B 단일 유저 챗봇·코딩 최고 속도',
            en: 'Fastest quiet desktop for 70B–120B single-user chat & coding',
            ja: '1人での70B–120Bのチャットとコーディングに最速の静音デスクトップ',
            es: 'El equipo de escritorio silencioso más rápido para chat y programación con 70B–120B para un solo usuario',
          }),
        },
        {
          machine: 'Mac Studio M3 Ultra (96GB–512GB)',
          href: null, // 이 기기의 상세 페이지는 아직 없다
          bandwidth: '819 GB/s',
          safeMem: pickLang(lang, {
            ko: '67~358 GB (70%)',
            en: '67–358 GB (70%)',
            ja: '67–358 GB (70%)',
            es: '67–358 GB (70%)',
          }),
          watts: '140W / 15W',
          price: pickLang(lang, {
            ko: '단종 · 후속 M5 Ultra $5,499부터',
            en: 'Discontinued · M5 Ultra from $5,499',
            ja: '販売終了 · M5 Ultraは$5,499から',
            es: 'Fuera de catálogo · M5 Ultra desde $5,499',
          }),
          fit: pickLang(lang, {
            ko: '초대형 MoE(DeepSeek V4·Kimi K3) & 초고속 단일 추론',
            en: 'Max interactive tok/s & giant 200B–400B+ MoE models via MLX',
            ja: '対話時の最高速度（tok/s）とMLXによる巨大な200B–400B+のMoEモデルの実行',
            es: 'Máxima velocidad interactiva en tok/s y modelos MoE gigantes de 200B–400B+ con MLX',
          }),
        },
        {
          machine: 'NVIDIA DGX Spark (128GB GB10)',
          href: `/${lang}/device/nvidia-dgx-spark-128gb/`,
          bandwidth: '273 GB/s',
          safeMem: '~89.6 GB (70%)',
          watts: '170W / 25W',
          price: pickLang(lang, {
            ko: '~$6,950 (~₩950만+)',
            en: '~$6,950',
            ja: '~$6,950',
            es: '~$6,950',
          }),
          fit: pickLang(lang, {
            ko: '네이티브 CUDA · 70B 파인튜닝 · FP4 200B · 2대 클러스터',
            en: 'Native CUDA, 70B LoRA fine-tuning, TensorRT FP4 (200B), 2-node cluster',
            ja: 'ネイティブCUDA、70BのLoRA微調整、TensorRT FP4 (200B)、2ノードクラスタ',
            es: 'CUDA nativo, ajuste fino con LoRA de 70B, TensorRT FP4 (200B) y clúster de 2 nodos',
          }),
        },
        {
          machine: 'Mac mini M4 Pro (64GB)',
          href: `/${lang}/device/mac-mini-m4-pro-64gb/`,
          bandwidth: '273 GB/s',
          safeMem: '~44.8 GB (70%)',
          watts: '45W / 7W',
          price: pickLang(lang, {
            ko: '단종 · 출시가 $1,999 (~₩319만)',
            en: '$1,999 at launch (discontinued)',
            ja: '発売時$1,999（販売終了）',
            es: '$1,999 en su lanzamiento (fuera de catálogo)',
          }),
          fit: pickLang(lang, {
            ko: '저소음 24시간 개인 AI 서버 (32B 코딩·RAG 가성비)',
            en: 'Silent 24/7 home AI server for 14B–32B coding & private RAG',
            ja: '14B–32Bでのコーディングと非公開のRAG向けの静音ホームAIサーバー（24/7）',
            es: 'Servidor doméstico de IA silencioso 24/7 para programación con 14B–32B y RAG privado',
          }),
        },
      ];

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([webAppJsonLd, faqJsonLd, breadcrumbJsonLd]),
        }}
      />

      {/* Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-teal-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-teal-300/40">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {copy.priceSyncedBadge}: {HARDWARE_ROI_CATALOG.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {copy.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {copy.heroSubtitle}
        </p>
      </section>

      {/* Mac Studio (M5 Max · M3 Ultra) vs NVIDIA DGX Spark Head-to-Head Summary Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl dark:text-white">
              {pickLang(lang, {
                ko: 'Mac Studio (M5 Max · M3 Ultra) vs NVIDIA DGX Spark 핵심 스펙 비교 (2026)',
                en: 'Mac Studio (M5 Max & M3 Ultra) vs NVIDIA DGX Spark — Quick Comparison (2026)',
                ja: 'Mac Studio (M5 Max & M3 Ultra) vs NVIDIA DGX Spark — 早見表 (2026)',
                es: 'Mac Studio (M5 Max & M3 Ultra) vs NVIDIA DGX Spark — Comparación rápida (2026)',
              })}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
              {pickLang(lang, {
                ko: '단일 유저 대화·코딩 속도(tok/s)는 메모리 대역폭이 2.2~3배 넓은 Mac Studio가 압도적이고, CUDA 파인튜닝·FP4 배포 테스트는 DGX Spark가 유리합니다. 아래 계산기에서 내 월 클라우드 비용 기준 본전 회수 기간을 바로 시뮬레이션하세요.',
                en: 'For single-user chat and coding tok/s, Mac Studio M5 Max (614 GB/s) and M3 Ultra (819 GB/s) beat DGX Spark (273 GB/s) by 2.2–3.0x. DGX Spark wins for native CUDA, 70B LoRA fine-tuning, and TensorRT-LLM NVFP4.',
                ja: '1人でのチャットやコーディングでは、Mac Studio M5 Max (614 GB/s) とM3 Ultra (819 GB/s) の生成速度（tok/s）はDGX Spark (273 GB/s) の2.2–3.0倍です。ネイティブCUDA、70BのLoRA微調整、TensorRT-LLM NVFP4ではDGX Sparkが優れています。',
                es: 'En chat y programación para un solo usuario, Mac Studio M5 Max (614 GB/s) y M3 Ultra (819 GB/s) alcanzan 2.2–3.0 veces los tok/s de DGX Spark (273 GB/s). DGX Spark destaca en CUDA nativo, ajuste fino con LoRA de 70B y TensorRT-LLM NVFP4.',
              })}
            </p>
          </div>
          <Link
            href={`/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`}
            className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
          >
            {pickLang(lang, {
              ko: 'RTX 5090 vs 5080 로컬 AI 비교 →',
              en: 'RTX 5090 vs 5080 for Local AI →',
              ja: 'ローカルAI向けにRTX 5090と5080を比較 →',
              es: 'RTX 5090 vs 5080 para IA local →',
            })}
          </Link>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '장비',
                  en: 'Machine',
                  ja: '機種',
                  es: 'Equipo',
                })}</th>
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '메모리 대역폭',
                  en: 'Bandwidth',
                  ja: 'メモリ帯域幅',
                  es: 'Ancho de banda',
                })}</th>
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '안전 가용 RAM',
                  en: 'Safe Usable RAM',
                  ja: '余裕を見込んだ使用可能RAM',
                  es: 'RAM disponible con margen de seguridad',
                })}</th>
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '소비전력 (부하/대기)',
                  en: 'Watts (Load/Idle)',
                  ja: '消費電力（ワット、負荷時/アイドル時）',
                  es: 'Vatios (con carga/en reposo)',
                })}</th>
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '참고 가격',
                  en: 'Typical Price',
                  ja: '一般的な価格',
                  es: 'Precio habitual',
                })}</th>
                <th className="px-3.5 py-2.5">{pickLang(lang, {
                  ko: '최적 용도',
                  en: 'Best For',
                  ja: 'おすすめの用途',
                  es: 'Uso ideal',
                })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {headToHeadRows.map((row) => (
                <tr key={row.machine} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-3.5 py-3 font-bold text-slate-900 dark:text-white">
                    {row.href ? (
                      <Link href={row.href} className="hover:text-blue-600 dark:hover:text-blue-400">
                        {row.machine}
                      </Link>
                    ) : (
                      row.machine
                    )}
                  </td>
                  <td className="px-3.5 py-3 font-mono font-bold text-blue-700 dark:text-blue-300">
                    {row.bandwidth}
                  </td>
                  <td className="px-3.5 py-3 text-slate-700 dark:text-slate-300">{row.safeMem}</td>
                  <td className="px-3.5 py-3 font-mono text-slate-700 dark:text-slate-300">{row.watts}</td>
                  <td className="px-3.5 py-3 font-semibold text-slate-900 dark:text-white">{row.price}</td>
                  <td className="px-3.5 py-3 text-slate-600 dark:text-slate-300">{row.fit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Reddit Tier Guide + Interactive Hardware vs Cloud Calculator + Auto Watchlist */}
      <HardwareRoiCalculator
        copy={{ ...copy, ...getRoiPresets(lang, text => translateUi(lang, text)) }}
        locale={lang}
        devices={localizeForClient(DEVICES, lang)}
        models={localizeForClient(LOCAL_MODELS, lang)}
        cloudServices={localizeForClient(CLOUD_AI_CATALOG.services, lang)}
        hardwareCatalog={localizeForClient(HARDWARE_ROI_CATALOG, lang)}
      />

      <AdSlot slotId="roi-mid-leaderboard" variant="horizontal" />

      {/* FAQ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {copy.faqTitle}
          </h2>
        </div>

        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {copy.faqs.map((faq, idx) => (
            <details key={idx} className="group py-4 first:pt-0 last:pb-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400">
                <span>{faq.q}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Share Bar */}
      <SocialShareBar
        locale={lang}
        url={buildCanonicalUrl(`/${lang}/roi/`)}
        title={copy.metaTitle}
        hashtags={['LocalAI', 'MacMini', 'DGXSpark', 'AISpecLab']}
      />

      {/* Bottom CTAs */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.scannerCta}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.homeCardSubtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href={`/${lang}/rankings/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <span>{pickLang(lang, {
              ko: '로컬+클라우드 AI 순위 보기',
              en: 'Best Local LLM Ranking',
              ja: 'ローカルLLMランキング',
              es: 'Clasificación de los mejores LLM locales',
            })}</span>
          </Link>
          <Link
            href={`/${lang}/cloud-ai/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <span>{copy.cloudGuideCta}</span>
          </Link>
          <Link
            href={`/${lang}/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
          >
            <span>{copy.scannerCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <AdSlot slotId="roi-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
