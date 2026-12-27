import { pickLang } from '@/lib/pick-lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cloud,
  ExternalLink,
  HardDrive,
  HelpCircle,
  ShieldAlert,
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

  const enTitle =
    model.slug === 'ltx-2-5-video'
      ? 'LTX-2 / LTX-2.5 Video Model: VRAM, Speed & Local Setup (2026)'
      : model.slug === 'deepseek-r1-distill-qwen-14b'
        ? 'DeepSeek R1 14B (Distill Qwen): VRAM, Speed & Local Setup (2026)'
        : `${model.name}: VRAM, Speed & Local Setup (2026)`;

  const koTitle =
    model.slug === 'ltx-2-5-video'
      ? 'LTX-2 / LTX-2.5 로컬 영상 AI: 필요 VRAM·속도·설치 가이드 (2026)'
      : model.slug === 'deepseek-r1-distill-qwen-14b'
        ? 'DeepSeek R1 14B 최소 사양 · VRAM · 로컬 실행 속도 (2026)'
        : `${model.name} 최소 사양 · VRAM · 로컬 실행 속도 (2026)`;

  const titleByLocale = {
    en: enTitle,
    ko: koTitle,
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

  return buildPageMetadata({
    locale: lang,
    subpath: `/model/${model.slug}/`,
    title: titleByLocale[lang],
    description: pickText(model.description, lang),
  });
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

  // Too big for any device in the catalog, so the page must not promise offline use.
  const needsServer = compatibleDevices.length === 0;
  const topDeviceNames = compatibleDevices
    .slice(0, 3)
    .map((d) => `${d.device.shortName} (~${d.rec.estimatedSpeed} ${model.speedUnit})`)
    .join(', ');

  const extraModelFaq =
    model.slug === 'deepseek-r1-distill-qwen-14b'
      ? pickLang(lang, {
        ko: [
            {
              q: 'DeepSeek R1 14B는 RTX 3060 12GB나 Mac 24GB에서도 끊김 없이 돌아가나요?',
              a: '네. DeepSeek R1 14B(DeepSeek-R1-Distill-Qwen-14B)는 Q4_K_M 기준 약 9.8GB~11.5GB 메모리를 사용합니다. RTX 3060 12GB(가용 11GB), RTX 4070 12GB, RTX 5080 16GB, Mac mini M4 24GB(가용 16.8GB)에서 오프라인 추론용으로 쾌적하게 동작합니다.',
            },
          ],
        en: [
            {
              q: 'Can DeepSeek R1 14B run smoothly on a 12GB GPU or 24GB Mac?',
              a: 'Yes. DeepSeek R1 14B (DeepSeek-R1-Distill-Qwen-14B) needs roughly 9.8–11.5 GB in Q4_K_M, fitting comfortably inside an RTX 3060 12GB, RTX 4070 12GB, RTX 5080 16GB, or 24GB Apple Silicon Mac completely offline.',
            },
          ],
        ja: [
            {
              q: '12GBのGPUや24GBのMacでDeepSeek R1 14Bは快適に動きますか？',
              a: 'はい。DeepSeek R1 14B (DeepSeek-R1-Distill-Qwen-14B) はQ4_K_Mで約9.8–11.5 GBを使います。RTX 3060 12GB、RTX 4070 12GB、RTX 5080 16GB、24GBのApple Silicon Macで完全にオフラインでも快適に動きます。',
            },
          ],
        es: [
            {
              q: '¿Funciona con fluidez DeepSeek R1 14B en una GPU de 12GB o un Mac de 24GB?',
              a: 'Sí. DeepSeek R1 14B (DeepSeek-R1-Distill-Qwen-14B) necesita unos 9.8–11.5 GB en Q4_K_M. Funciona con fluidez y sin conexión en una RTX 3060 12GB, RTX 4070 12GB, RTX 5080 16GB o un Mac con Apple Silicon de 24GB.',
            },
          ],
      })
      : model.slug === 'ltx-2-5-video'
        ? pickLang(lang, {
          ko: [
              {
                q: '기존 LTX-2와 LTX-2.5의 차이는 무엇인가요?',
                a: 'LTX-2.5는 Lightricks의 LTX-2 / LTX-Video 계열을 발전시킨 2026년 주력 오픈 비디오 모델로, 영상 프레임과 현장 효과음·배경 오디오를 단일 패스로 동기화 생성하며 ComfyUI와 diffusers에서 FP8/Q4_K_M 양자화로 16GB~24GB+ GPU에서 구동됩니다.',
              },
            ],
          en: [
              {
                q: 'How does LTX-2.5 differ from LTX-2 for local video generation?',
                a: 'Lightricks LTX-2.5 succeeds the earlier LTX-2 / LTX-Video releases with a dual-stream DiT architecture that generates temporally synchronized video and realistic foley audio in one local pass on 16GB–24GB+ GPUs via ComfyUI.',
              },
            ],
          ja: [
              {
                q: 'ローカルで動画を生成する場合、LTX-2.5はLTX-2とどう違いますか？',
                a: 'LTX-2 / LTX-Videoの後継であるLightricks LTX-2.5は、デュアルストリームのDiTを採用しています。16GB–24GB+のGPUでComfyUIを使うと、映像とそれに同期したリアルな効果音をローカルで一度に生成できます。',
              },
            ],
          es: [
              {
                q: '¿En qué se diferencia LTX-2.5 de LTX-2 al generar video en local?',
                a: 'Lightricks LTX-2.5 sucede a LTX-2 / LTX-Video. Su arquitectura DiT de doble flujo genera video y efectos de sonido realistas sincronizados en una sola pasada local con ComfyUI en GPU de 16GB–24GB+.',
              },
            ],
        })
        : [];

  const modelFaqs = [
    ...extraModelFaq,
    pickLang(lang, {
      ko: {
          q: `${model.name} 실행에 필요한 최소 VRAM·RAM 용량은 얼마인가요?`,
          a: `${model.recommendedQuant} 양자화 기준 최소 ${model.minMemoryGB}GB, 긴 컨텍스트 포함 권장 ${model.recommendedMemoryGB}GB의 가용 메모리가 필요합니다. 디스크 저장 공간은 약 ${model.diskSizeGB}GB(100Mbps 기준 약 ${dlMinutes}분 다운로드)를 확보하세요.`,
        },
      en: {
          q: `How much VRAM or RAM do I need to run ${model.name} locally?`,
          a: `In ${model.recommendedQuant} quantization, ${model.name} requires at least ${model.minMemoryGB} GB usable memory (${model.recommendedMemoryGB} GB recommended for longer context) and ${model.diskSizeGB} GB of free disk space.`,
        },
      ja: {
          q: `${model.name}をローカルで動かすには、VRAMまたはRAMがどれくらい必要ですか？`,
          a: `${model.name}を${model.recommendedQuant}で量子化した場合、使用可能なメモリが最低${model.minMemoryGB} GB（長いコンテキストには${model.recommendedMemoryGB} GBを推奨）、ディスクの空き容量が${model.diskSizeGB} GB必要です。`,
        },
      es: {
          q: `¿Cuánta VRAM o RAM necesitas para ejecutar ${model.name} en local?`,
          a: `Con cuantización ${model.recommendedQuant}, ${model.name} necesita al menos ${model.minMemoryGB} GB de memoria disponible (se recomiendan ${model.recommendedMemoryGB} GB para contextos más largos) y ${model.diskSizeGB} GB de espacio libre en disco.`,
        },
    }),
    pickLang(lang, {
      ko: {
          q: `${model.name}을 가장 쾌적하게 돌릴 수 있는 대표 기기는 무엇인가요?`,
          a: topDeviceNames
            ? `대표 추천 기기는 ${topDeviceNames} 등입니다. 상단의 내 PC 3초 진단을 실행하면 보유 중인 GPU·맥북의 예상 속도를 즉시 계산해 드립니다.`
            : `일반 PC에서는 쾌적하게 돌리기 어렵습니다. 가용 VRAM 또는 통합 메모리가 최소 ${model.minMemoryGB}GB 필요하므로 대용량 메모리 워크스테이션이나 멀티 GPU 서버가 필요합니다.`,
        },
      en: {
          q: `Which GPUs and Macs run ${model.name} best?`,
          a: topDeviceNames
            ? `Top compatible hardware includes ${topDeviceNames}. Run our instant browser hardware scan to see exact tok/s estimates on your own GPU or Mac.`
            : `No ordinary PC runs it comfortably. It needs at least ${model.minMemoryGB} GB of usable VRAM or unified memory, which means a high-memory workstation or a multi-GPU server.`,
        },
      ja: {
          q: `${model.name}を最も快適に使えるGPUやMacはどれですか？`,
          a: topDeviceNames
            ? `特におすすめなのは${topDeviceNames}などです。ブラウザですぐにハードウェアをスキャンして、お使いのGPUやMacでの推定速度（tok/s）を詳しく確認できます。`
            : `一般的なPCでは快適に動きません。使用可能なVRAMまたはユニファイドメモリが最低${model.minMemoryGB} GB必要なため、大容量メモリ搭載のワークステーションか複数のGPUを搭載したサーバーが必要です。`,
        },
      es: {
          q: `¿En qué GPU y Mac funciona mejor ${model.name}?`,
          a: topDeviceNames
            ? `Entre los equipos más compatibles están ${topDeviceNames}. Ejecuta el análisis instantáneo en el navegador para obtener una estimación precisa de los tok/s en tu GPU o Mac.`
            : `Ningún PC convencional lo ejecuta con fluidez. Necesitas al menos ${model.minMemoryGB} GB de VRAM o memoria unificada disponible, por lo que hace falta una estación de trabajo con mucha memoria o un servidor con varias GPU.`,
        },
    }),
    pickLang(lang, {
      ko: {
          q: `${model.name}의 체감 성능은 클라우드 AI 중 어느 수준인가요?`,
          a: needsServer
            ? `${model.cloudEquivalent} 수준입니다. ${model.license} 라이선스이지만 서버급 메모리가 필요해, 일반 PC에서는 인터넷 API로 쓰는 편이 현실적입니다.`
            : `커뮤니티 실사용 기준 ${model.cloudEquivalent} 수준에 근접하며, ${model.license} 라이선스로 ${model.installGuide.guiToolName} 공식 앱을 통해 100% 오프라인으로 안전하게 실행할 수 있습니다.`,
        },
      en: {
          q: `How smart is ${model.name} compared to Cloud AI, and how do I install it safely?`,
          a: `${model.name} performs roughly at the ${model.cloudEquivalent} level under the ${model.license} license. Always download via verified official links (${model.installGuide.guiToolName} or official Hugging Face repos) to avoid scam installers.`,
        },
      ja: {
          q: `${model.name}の性能はクラウドAIと比べてどうですか？安全にインストールする方法はありますか？`,
          a: `${model.name}の性能はおおむね${model.cloudEquivalent}と同等で、ライセンスは${model.license}です。偽のインストーラーを避けるため、必ず確認済みの公式リンク（${model.installGuide.guiToolName}またはHugging Faceの公式リポジトリ）からダウンロードしてください。`,
        },
      es: {
          q: `¿Cómo se compara ${model.name} con la IA en la nube y cómo puedes instalarlo de forma segura?`,
          a: `${model.name} ofrece un rendimiento similar al de ${model.cloudEquivalent} y usa la licencia ${model.license}. Para evitar instaladores fraudulentos, descarga siempre desde enlaces oficiales verificados (${model.installGuide.guiToolName} o repositorios oficiales de Hugging Face).`,
        },
    }),
  ];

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
        name: model.name,
        item: buildCanonicalUrl(`/${lang}/model/${model.slug}/`),
      },
    ],
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: modelFaqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbJsonLd, faqJsonLd]) }}
      />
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
      {!needsServer && (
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
      )}

      {/* Model FAQ & Internal Navigation */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {pickLang(lang, {
              ko: `${model.name} 자주 묻는 질문 (FAQ)`,
              en: `${model.name} Local Setup FAQ`,
              ja: `${model.name}のローカルセットアップに関するよくある質問（FAQ）`,
              es: `Preguntas frecuentes sobre la configuración local de ${model.name}`,
            })}
          </h2>
        </div>

        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {modelFaqs.map((faq, idx) => (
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

        <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5 dark:border-slate-800">
          <Link
            href={`/${lang}/rankings/`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"
          >
            <span>{pickLang(lang, {
              ko: '최신 로컬 LLM 순위 비교',
              en: 'Best local LLM ranking',
              ja: 'ローカルLLMランキング',
              es: 'Clasificación de los mejores LLM locales',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{pickLang(lang, {
              ko: 'RTX 5090 vs 5080 로컬 AI 비교',
              en: 'RTX 5090 vs 5080 for local AI',
              ja: 'ローカルAI向けにRTX 5090と5080を比較',
              es: 'RTX 5090 vs 5080 para IA local',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href={`/${lang}/roi/`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>{pickLang(lang, {
              ko: 'Mac Studio vs DGX Spark 계산기',
              en: 'Mac Studio vs DGX Spark calculator',
              ja: 'Mac Studio vs DGX Spark 比較計算ツール',
              es: 'Calculadora de Mac Studio vs DGX Spark',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
