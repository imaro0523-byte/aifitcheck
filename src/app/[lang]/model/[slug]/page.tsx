import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  ExternalLink,
  HardDrive,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  buildCanonicalUrl,
  isValidLocale,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { getDictionary, pickList, pickText } from '@/lib/i18n';
import { DEVICES, getModelBySlug, LOCAL_MODELS } from '@/lib/catalog';
import {
  buildProfileFromDevice,
  calculateDownloadMinutes,
  evaluateModelCompatibility,
} from '@/lib/calculator';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  const params: { lang: string; slug: string }[] = [];
  for (const lang of SUPPORTED_LOCALES) {
    for (const model of LOCAL_MODELS) {
      params.push({ lang, slug: model.slug });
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
  const model = getModelBySlug(slug);
  if (!model) return {};

  const titleByLocale = {
    en: `${model.name} Requirements, VRAM & Safe Official Download`,
    ko: `${model.name} 최소 사양 · VRAM 요구량 및 공식 안전 설치 가이드`,
    ja: `${model.name} 推奨スペック・必要VRAMと安全な公式インストール手順`,
    'zh-cn': `${model.name} 最低配置要求、显存需求与官方安全安装指南`,
    'zh-tw': `${model.name} 最低規格需求、VRAM 建議與防詐官方安裝指南`,
    vi: `Cấu hình chạy ${model.name}, yêu cầu VRAM & Tải chính thức an toàn`,
    id: `Spesifikasi Minimum ${model.name}, Kebutuhan VRAM & Unduhan Resmi Aman`,
    th: `สเปกขั้นต่ำ ${model.name}, ความต้องการ VRAM และวิธีติดตั้งทางการปลอดภัย`,
    es: `Requisitos de ${model.name}, VRAM y Descarga Oficial Segura`,
    hi: `${model.name} हार्डवेयर आवश्यकताएं, VRAM और सुरक्षित आधिकारिक डाउनलोड`,
    ar: `متطلبات ${model.name} وذاكرة VRAM ودليل التثبيت الرسمي الآمن`,
    fr: `Prérequis ${model.name}, VRAM et Téléchargement Officiel Sûr`,
    de: `${model.name} Systemanforderungen, VRAM & Sicherer Download`,
    pt: `Requisitos do ${model.name}, VRAM e Download Oficial Seguro`,
    it: `Requisiti ${model.name}, VRAM e Download Ufficiale Sicuro`,
  } as const;

  return {
    title: titleByLocale[lang],
    description: pickText(model.description, lang),
    alternates: {
      canonical: buildCanonicalUrl(`/${lang}/model/${model.slug}/`),
    },
  };
}

export default async function ModelDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }
  const model = getModelBySlug(slug);
  if (!model) {
    notFound();
  }

  const dict = getDictionary(lang);
  const dlMinutes = calculateDownloadMinutes(model.diskSizeGB);

  const compatibleDevices = DEVICES.map((device) => {
    const profile = buildProfileFromDevice(device);
    const rec = evaluateModelCompatibility(model, profile);
    return { device, rec };
  })
    .filter((entry) => entry.rec.status === 'optimal' || entry.rec.status === 'runnable')
    .sort((a, b) => a.device.popularityRank - b.device.popularityRank)
    .slice(0, 12);

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-slate-500 dark:text-slate-400">
        <Link href={`/${lang}/`} className="hover:text-blue-600 dark:hover:text-blue-400">
          {dict.modelDetail.breadcrumbHome}
        </Link>
        <span className="mx-2">/</span>
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {model.name}
        </span>
      </nav>

      {/* Hero Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                {model.cloudEquivalent}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {model.developer} · {model.parameterCountB}B · {model.license}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
              {model.name}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {pickText(model.description, lang)}
            </p>
          </div>

          <Link
            href={`/${lang}/`}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
          >
            <span>{dict.modelDetail.testMyDeviceCta}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Requirements Grid */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">{dict.modelCard.quantLabel}</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {model.recommendedQuant}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              {dict.modelCard.memoryReqLabel}
            </p>
            <p className="mt-1 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
              {model.minMemoryGB}–{model.recommendedMemoryGB} GB
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">{dict.modelCard.diskLabel}</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              {model.diskSizeGB} GB
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950/60">
            <p className="text-xs text-slate-500">{dict.modelCard.downloadTimeLabel}</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
              ~{dlMinutes} {dict.modelCard.minUnit}
            </p>
          </div>
        </div>
      </section>

      {/* Best For & Limitations */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
            <span>{dict.modelDetail.bestForTitle}</span>
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {pickList(model.bestFor, lang).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <AlertTriangle className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <span>{dict.modelDetail.limitationsTitle}</span>
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {pickList(model.limitations, lang).map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Verified Anti-Scam Install Guide */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <span>{dict.modelDetail.installSectionTitle}</span>
          </h2>
          <span className="text-xs text-slate-500">
            {dict.installModal.lastVerifiedLabel}: {model.installGuide.lastVerified}
          </span>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <p className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{pickText(model.installGuide.scamWarningExample, lang)}</span>
          </p>
        </div>

        <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
          {pickList(model.installGuide.guiSteps, lang).map((step, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>

        {model.installGuide.cliCommand && (
          <div className="rounded-xl bg-slate-900 px-4 py-3 font-mono text-sm text-emerald-300">
            <code>{model.installGuide.cliCommand}</code>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          <a
            href={model.installGuide.guiToolUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{model.installGuide.guiToolName}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          {model.officialLinks.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-600 dark:border-slate-700 dark:text-slate-200"
            >
              <span>{link.label}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ))}
        </div>
      </section>

      <AdSlot slotId="model-mid-leaderboard" variant="horizontal" />

      {/* Popular Compatible Devices */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
          <HardDrive className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>{dict.modelDetail.compatibleDevicesTitle}</span>
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {compatibleDevices.map(({ device, rec }) => (
            <Link
              key={device.slug}
              href={`/${lang}/device/${device.slug}/`}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-500 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {device.shortName}
                </p>
                <p className="text-xs text-slate-500">
                  {device.vramGB}GB · {device.memoryBandwidthGBs} GB/s
                </p>
              </div>
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {rec.estimatedSpeed} {model.speedUnit}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
