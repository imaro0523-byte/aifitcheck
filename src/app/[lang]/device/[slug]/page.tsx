import { familyOf, modelsFor, portableTextModel } from '@/lib/compare';
import { translateUi } from '@/lib/ui-text';
import { fillUi } from '@/lib/fill-ui';
import { pickLang } from '@/lib/pick-lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Lightbulb,
  ShieldCheck,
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
  CLOUD_AI_CATALOG,
  DEVICES,
  getDeviceBySlug,
  LOCAL_MODELS,
} from '@/lib/catalog';
import {
  buildHybridDiagnosisReport,
  buildProfileFromDevice,
} from '@/lib/calculator';
import { AdSlot } from '@/components/AdSlot';
import { DeviceGuide, guideInfo } from '@/components/DeviceGuide';

export function generateStaticParams() {
  const params: { lang: string; slug: string }[] = [];
  for (const lang of SUPPORTED_LOCALES) {
    for (const device of DEVICES) {
      params.push({ lang, slug: device.slug });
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
  const device = getDeviceBySlug(slug);
  if (!device) return {};

  const dName = device.name.length > 32 ? device.shortName : device.name;
  const guide = guideInfo(lang,device);

  const titleByLocale = {
    en: `{name} Local AI Compatibility & Benchmark`,
    ko: `{name} 로컬 AI 호환성 · VRAM 실행 모델 진단`,
    ja: `{name} ローカルAI対応モデル・ベンチマーク診断`,
    'zh-cn': `{name} 本地 AI 兼容性与可运行模型评测`,
    'zh-tw': `{name} 本地 AI 相容性與可執行模型評測`,
    vi: `Độ tương thích Local AI & Benchmark cho {name}`,
    id: `Kompatibilitas Local AI & Benchmark {name}`,
    th: `ความเข้ากันได้ Local AI และผลทดสอบ {name}`,
    es: `Compatibilidad de IA Local para {name}`,
    hi: `{name} Local AI संगतता और बेंचमार्क`,
    ar: `توافق الذكاء الاصطناعي المحلي لجهاز {name}`,
    fr: `Compatibilité IA Locale pour {name}`,
    de: `{name} Lokale KI-Kompatibilität & Benchmark`,
    pt: `Compatibilidade de IA Local para {name}`,
    it: `Compatibilità IA Locale per {name}`,
  } as const;

  return buildPageMetadata({
    locale: lang,
    subpath: `/device/${device.slug}/`,
    title: guide?.question ?? fillUi(translateUi(lang, titleByLocale[lang]), { name: dName }),
    description: guide?.description ?? pickText(device.architectureTip, lang),
  });
}

export default async function DeviceDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }
  const device = getDeviceBySlug(slug);
  if (!device) {
    notFound();
  }

  const dict = getDictionary(lang);
  const profile = buildProfileFromDevice(device, { source: 'manual-selection' });
  const family = familyOf(device);
  const mobile = device.memoryType === 'mobile-ram';
  const candidates = mobile
    ? modelsFor(family === 'iphone' ? 'iphone' : 'android', LOCAL_MODELS)
    : LOCAL_MODELS.filter(m => m.category !== 'mobile' || portableTextModel(m) ||
      (family === 'mac' && m.slug === 'draw-things-sdxl-turbo'));
  const report = buildHybridDiagnosisReport(
    profile,
    candidates,
    CLOUD_AI_CATALOG.services
  );

  const allRecommendations = [
    ...report.recommendationsByCategory.chat,
    ...report.recommendationsByCategory.coding,
    ...report.recommendationsByCategory.image,
    ...report.recommendationsByCategory['voice-video'],
    ...report.recommendationsByCategory.mobile,
  ];

  const statusBadge = (status: string) => {
    switch (status) {
      case 'optimal':
        return {
          text: dict.modelCard.statusOptimal,
          cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
        };
      case 'runnable':
        return {
          text: dict.modelCard.statusRunnable,
          cls: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
        };
      case 'partial-offload':
        return {
          text: dict.modelCard.statusPartialOffload,
          cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
        };
      default:
        return {
          text: dict.modelCard.statusTooHeavy,
          cls: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
        };
    }
  };

  const isRtx5090Or5080 =
    device.slug === 'rtx-5090-32gb' || device.slug === 'rtx-5080-16gb';
  const isMacOrDgx =
    device.slug.startsWith('mac-studio') ||
    device.slug.startsWith('mac-mini') ||
    device.slug === 'nvidia-dgx-spark-128gb';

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
        name: device.shortName,
        item: buildCanonicalUrl(`/${lang}/device/${device.slug}/`),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500 dark:text-slate-400">
        <Link href={`/${lang}/`} className="hover:text-blue-600 dark:hover:text-blue-400">
          {dict.deviceDetail.breadcrumbHome}
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {device.shortName}
        </span>
      </nav>

      {/* Hero Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              {dict.devicePicker.categoryLabels[device.category]} · {device.architecture.toUpperCase()}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {device.name}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {dict.scanner.scoreLabel}: <strong>{report.score}/100</strong> ({report.grade}) ·{' '}
              {dict.deviceDetail.runnableModelsCount}: <strong>{report.runnableCount}/{candidates.length}</strong>
            </p>
          </div>

          <Link
            href={`/${lang}/?device=${device.slug}&ram=${device.defaultRamGB}`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            <span>{dict.deviceDetail.checkYourDeviceCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {family && (
          <div className="mt-5"><DeviceGuide lang={lang} device={device} /></div>
        )}
        {/* Spec Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">
              {device.memoryType === 'dedicated-vram'
                ? dict.scanner.vramLabel
                : dict.scanner.unifiedMemoryLabel}
            </p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {device.vramGB} GB
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              {dict.scanner.usableMemoryLabel}
            </p>
            <p className="mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
              {report.usableMemoryGB} GB
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">Bandwidth</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {device.memoryBandwidthGBs} GB/s
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">FP16 Compute</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {device.fp16Tflops} TFLOPS
            </p>
          </div>
        </div>
      </section>

      {/* Contextual Comparison & Ranking Cross-Links */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-4 dark:border-blue-900/60 dark:bg-blue-950/30">
        <p className="text-xs font-semibold text-slate-800 sm:text-sm dark:text-slate-200">
          {isRtx5090Or5080
            ? pickLang(lang, {
              ko: 'RTX 5090(32GB)과 RTX 5080(16GB) 중 고민 중이신가요? VRAM·속도·전력·가격을 직접 비교해 보세요.',
              en: 'Deciding between RTX 5090 (32GB) and RTX 5080 (16GB)? Compare usable VRAM, tok/s, watts and price side by side.',
              ja: 'RTX 5090 (32GB) と RTX 5080 (16GB) で迷っていますか？実際に使えるVRAM、tok/s、消費電力（ワット）、価格を並べて比較できます。',
              es: '¿Dudas entre RTX 5090 (32GB) y RTX 5080 (16GB)? Compara la VRAM disponible, los tok/s, el consumo en vatios y el precio.',
            })
            : isMacOrDgx
              ? pickLang(lang, {
                ko: 'Mac Studio · Mac mini · NVIDIA DGX Spark 기기값과 전기료, 클라우드 구독 대비 본전 회수 기간을 비교해 보세요.',
                en: 'Compare Mac Studio (M5 Max & M3 Ultra), Mac mini, and NVIDIA DGX Spark cost, watts, and break-even vs Cloud AI.',
                ja: 'Mac Studio (M5 Max & M3 Ultra)、Mac mini、NVIDIA DGX Sparkの価格、消費電力（ワット）、クラウドAIと比べて元が取れるまでの期間を比較できます。',
                es: 'Compara el precio y el consumo en vatios de Mac Studio (M5 Max & M3 Ultra), Mac mini y NVIDIA DGX Spark y calcula cuándo recuperas la inversión frente a la IA en la nube.',
              })
              : pickLang(lang, {
                ko: '이 기기에서 돌릴 최적 모델을 VRAM 구간별 최신 AI 모델 순위와 비교해 보세요.',
                en: 'See how the models runnable on this device rank on our weekly Local + Cloud AI leaderboard.',
                ja: 'このデバイスで動くモデルの順位を、ローカルAIとクラウドAIの週間総合ランキングで確認できます。',
                es: 'Consulta la posición de los modelos que puedes ejecutar en este dispositivo en la clasificación semanal de IA local y en la nube.',
              })}
        </p>
        <div className="flex flex-wrap gap-2">
          {isRtx5090Or5080 && (
            <Link
              href={`/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              <span>{pickLang(lang, {
                ko: 'RTX 5090 vs 5080 로컬 AI 비교',
                en: 'RTX 5090 vs 5080 for local AI',
                ja: 'ローカルAI向けにRTX 5090と5080を比較',
                es: 'RTX 5090 vs 5080 para IA local',
              })}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
          <Link
            href={`/${lang}/roi/`}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              isMacOrDgx
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300'
            }`}
          >
            <span>{pickLang(lang, {
              ko: 'Mac Studio vs DGX Spark 계산기',
              en: 'Mac Studio vs DGX Spark calculator',
              ja: 'Mac Studio vs DGX Spark 比較計算ツール',
              es: 'Calculadora de Mac Studio vs DGX Spark',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/${lang}/rankings/`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300"
          >
            <span>{pickLang(lang, {
              ko: '로컬 LLM 순위 보기',
              en: 'Best local LLM ranking',
              ja: 'ローカルLLMランキング',
              es: 'Clasificación de los mejores LLM locales',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Architecture-Specific Tip & Highlights */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-blue-200 bg-blue-50/60 p-6 dark:border-blue-900/60 dark:bg-blue-950/25">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Lightbulb className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>{dict.deviceDetail.architectureTipTitle}</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {pickText(device.architectureTip, lang)}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{dict.deviceDetail.highlightsTitle}</span>
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {pickList(device.highlights, lang).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <AdSlot slotId="device-mid-leaderboard" variant="horizontal" />

      {/* Compatible Models Table */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {dict.deviceDetail.compatibleModelsTitle}
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Est. Speed</th>
                <th className="px-4 py-3">{mobile ? dict.modelCard.installButton : family ? 'Artificial Analysis' : dict.modelCard.cloudEquivPrefix}</th>
                <th className="px-4 py-3">{dict.modelCard.diskLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {allRecommendations.map((rec) => {
                const badge = statusBadge(rec.status);
                return (
                  <tr key={rec.model.slug} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      <Link
                        href={`/${lang}/model/${rec.model.slug}/`}
                        className="hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {rec.model.name}
                      </Link>
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        ({rec.model.recommendedQuant})
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {rec.estimatedSpeed} {rec.model.speedUnit}
                    </td>
                    <td className="px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
                      {mobile ? rec.model.installGuide.guiToolName : family
                        ? ['qwen-4-35b-a3b', 'meta-muse-glimmer-1-5-30b', 'deepseek-v4-1-flash-1214'].includes(rec.model.slug)
                          ? <Link className="hover:underline" href={`/${lang}/${family}/?device=${device.slug}#quality`}>Claude · Codex · Gemini ↗</Link>
                          : '—'
                        : rec.model.cloudEquivalent}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                      {rec.model.diskSizeGB} GB
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
