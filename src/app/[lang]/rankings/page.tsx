import { fillUi } from '@/lib/fill-ui';
import { translateUi } from '@/lib/ui-text';
import { pickLang } from '@/lib/pick-lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Cpu,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { Locale } from '@/types/schema';
import {
  buildCanonicalUrl,
  buildPageMetadata,
  isValidLocale,
  SITE_NAME,
  SUPPORTED_LOCALES,
} from '@/lib/site-config';
import { localizeForClient } from '@/lib/localize';
import { RANKINGS } from '@/lib/catalog';
import { getRankingsUiCopy } from '@/lib/rankings-i18n';
import { RankingsExplorer } from '@/components/rankings/RankingsExplorer';
import { CompareLinks } from '@/components/CompareLinks';
import { SocialShareBar } from '@/components/SocialShareBar';
import { AdSlot } from '@/components/AdSlot';

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((lang) => ({ lang }));
}

function formatMonthLabel(isoDate: string, locale: Locale): string {
  const [yr, mo] = isoDate.split('-').map(Number);
  const year = yr || 2026;
  const month = mo || 12;
  const enMonths = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const mName = enMonths[month - 1] ?? 'December';
  if (locale === 'es') {
    const esMonths = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    return `${esMonths[month - 1] ?? 'diciembre'} de ${year}`;
  }
  if (locale === 'ko') return `${year}년 ${month}월`;
  if (locale === 'ja' || locale === 'zh-cn' || locale === 'zh-tw') return `${year}年${month}月`;
  return fillUi(translateUi(locale, '{month} {year}'), {
    month: translateUi(locale, mName), year,
  });
}

function getDynamicLeaders() {
  const chatEntries = RANKINGS.entries.filter((e) => e.category === 'chat');
  const combinedTop = chatEntries
    .filter((e) => typeof e.combinedRank === 'number')
    .sort((a, b) => (a.combinedRank ?? 99) - (b.combinedRank ?? 99));
  const cloudTop = chatEntries
    .filter((e) => e.track === 'cloud')
    .sort((a, b) => a.rank - b.rank);
  const localTop = chatEntries
    .filter((e) => e.track === 'local')
    .sort((a, b) => a.rank - b.rank);

  const top1 = combinedTop[0]?.name ?? 'Anthropic Claude Opus 5.6';
  const top2 = combinedTop[1]?.name ?? 'OpenAI GPT-6.3 Astra';
  const top3 = combinedTop[2]?.name ?? 'Google Gemini 4';
  const openAiModel =
    cloudTop.find((e) => e.provider.toLowerCase().includes('openai'))?.name ??
    'OpenAI GPT-6.3 Astra';
  const bestLocal = localTop[0]?.name ?? 'Moonshot Kimi K3.1 Pro';
  const secondLocal = localTop[1]?.name ?? 'DeepSeek V4.1 Flash';
  // By id, not by position: models ranked above it may need a server.
  const singleGpuLocal = localTop.find((e) => e.id === 'local-chat-qwen4')?.name ?? 'Alibaba Qwen4-35B-A3B / Qwen3.8-27B';
  return { top1, top2, top3, openAiModel, bestLocal, secondLocal, singleGpuLocal, combinedTop };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isValidLocale(lang)) return {};
  const copy = translateUi(lang, getRankingsUiCopy(lang));
  const monthLabel = formatMonthLabel(RANKINGS.lastSynced, lang);
  const { top1, top2, top3 } = getDynamicLeaders();

  const dynamicTitle =
    lang === 'en'
      ? `AI Model Ranking & Leaderboard (${monthLabel}) — Local + Cloud`
      : lang === 'ko'
        ? `AI 모델 순위·리더보드 (${monthLabel}) — 로컬+클라우드 통합`
        : copy.metaTitle;

  const dynamicDescription =
    lang === 'en'
      ? `${monthLabel} AI model ranking: ${top1}, ${top2} and ${top3} lead the combined leaderboard. Compare local vs cloud AI by benchmark, price and hardware. Updated weekly.`
      : lang === 'ko'
        ? `${monthLabel} AI 모델 순위: ${top1}, ${top2}, ${top3} 및 오픈웨이트 로컬 AI 최강자를 벤치마크·가격·필요 VRAM 기준으로 한눈에 비교합니다.`
        : copy.metaDescription;

  return buildPageMetadata({
    locale: lang,
    subpath: '/rankings/',
    title: dynamicTitle,
    description: dynamicDescription,
  });
}

export default async function RankingsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isValidLocale(lang)) {
    notFound();
  }

  const copy = translateUi(lang, getRankingsUiCopy(lang));
  const monthLabel = formatMonthLabel(RANKINGS.lastSynced, lang);
  const { top1, top2, top3, openAiModel, bestLocal, secondLocal, singleGpuLocal, combinedTop } =
    getDynamicLeaders();

  const heroTitle =
    lang === 'en'
      ? `AI Ranking: Best AI Models Ranked (${monthLabel})`
      : lang === 'ko'
        ? `AI 모델 순위·리더보드 (${monthLabel}) — 로컬 + 클라우드 통합`
        : copy.heroTitle;

  const faqs = pickLang(lang, {
    ko: [
        {
          q: '지금 현존하는 전 세계 1위 AI 모델은 무엇인가요?',
          a: `{monthLabel} 기준 통합 순위 1위는 {top1}, 2위는 {top2}(LMArena 텍스트·웹개발 1위), 3위는 {top3}입니다. 벤치마크가 갱신될 때마다 매주 업데이트됩니다.`,
        },
        {
          q: 'ChatGPT(OpenAI)는 현재 AI 순위에서 몇 위인가요?',
          a: `ChatGPT 최신 플래그십인 {openAiModel}는 {monthLabel} 기준 통합 2위(Artificial Analysis v5.1 61점, 1위 Claude Opus 5.6은 65점)이며 LMArena 텍스트·웹개발 부문 1위를 기록 중입니다.`,
        },
        {
          q: '집 PC나 맥북에서 돌릴 수 있는 최고의 로컬 LLM은 무엇인가요?',
          a: `8GB GPU(RTX 4060)는 Qwen 3.5 9B, 12GB GPU(RTX 3060/4070)는 Gemma 4 12B, 16GB GPU·24GB 맥은 Gemma 4 26B-A4B 또는 DeepSeek-R1 14B, 단일 24GB GPU·32GB 맥은 Qwen 4 35B-A3B / Qwen 3.8 27B / EXAONE 4.5 33B가 최고 균형을 보입니다.`,
        },
        {
          q: '로컬 오픈웨이트 AI가 ChatGPT나 Claude 수준에 근접했나요?',
          a: `{bestLocal}·{secondLocal} 등 최상위 오픈웨이트 모델도 종합 지능 지수에서는 아직 유료 최상위 모델과 차이가 있습니다(Artificial Analysis 43점 대 65점). 다만 문서 요약·번역·간단한 코딩처럼 범위가 정해진 작업은 로컬 모델로도 충분한 경우가 많습니다. 핵심 선택 기준은 기기 비용 vs 월 구독료와 보안입니다.`,
        },
      ],
    en: [
        {
          q: 'What is the #1 AI model right now?',
          a: `As of {monthLabel}, {top1} leads the combined ranking, with {top2} second (#1 on LMArena Text & WebDev) and {top3} third. Rankings sync weekly as benchmark data updates.`,
        },
        {
          q: 'Where does ChatGPT rank among AI models?',
          a: `{openAiModel}, powering ChatGPT's flagship tier, ranks #2 in our combined ranking (Artificial Analysis v5.1: 61, vs 65 for Claude Opus 5.6) and #1 on LMArena Text and WebDev as of {monthLabel}.`,
        },
        {
          q: 'What is the best local LLM I can run at home?',
          a: `It depends on your safe usable VRAM: 8GB cards run Qwen 3.5 9B smoothly, 12GB opens Gemma 4 12B, 16GB/24GB Macs shine with Gemma 4 26B-A4B & DeepSeek-R1 14B, and 24GB–32GB GPUs reach Qwen 4 35B-A3B and Qwen 3.8 27B.`,
        },
        {
          q: 'Are local AI models as good as ChatGPT or Claude?',
          a: `Flagship open-weight models ({bestLocal}, {secondLocal}) still trail the best cloud models on overall intelligence (43 vs 65 on Artificial Analysis), but are often good enough for focused jobs such as summaries, translation and simple coding, with full privacy. Compare total hardware + electricity cost against monthly subscriptions in our PC vs Cloud calculator.`,
        },
      ],
    ja: [
        {
          q: '現在1位のAIモデルは何ですか？',
          a: `{monthLabel}時点の総合首位は{top1}で、2位は{top2}（LMArena TextとWebDevで1位）、3位は{top3}です。ベンチマークの更新に合わせて毎週順位を更新しています。`,
        },
        {
          q: 'AIモデルの中でChatGPTは何位ですか？',
          a: `{monthLabel}時点で、ChatGPTの最上位プランを支える{openAiModel}は総合2位（Artificial Analysis v5.1で61点、Claude Opus 5.6は65点）、LMArena TextとWebDevで1位です。`,
        },
        {
          q: '自宅で使える最適なローカルLLMは何ですか？',
          a: '余裕を見込んだ使用可能なVRAMによります。8GBのGPUではQwen 3.5 9Bが快適に動き、12GBならGemma 4 12Bも使えます。16GB/24GBのMacではGemma 4 26B-A4BとDeepSeek-R1 14Bが特に快適で、24GB–32GBのGPUではQwen 4 35B-A3BやQwen 3.8 27Bも動きます。',
        },
        {
          q: 'ローカルAIモデルの性能はChatGPTやClaudeと同等ですか？',
          a: `重みを公開している最上位モデル（{bestLocal}、{secondLocal}）の総合知能は、最高水準のクラウドモデルにまだ及びません（Artificial Analysisで43対65）。ただし、要約、翻訳、簡単なコーディングなど用途を絞れば十分な場合が多く、プライバシーも完全に守れます。PCとクラウドの比較計算ツールで機器代と電気代の合計を月額料金と比較してください。`,
        },
      ],
    es: [
        {
          q: '¿Qué modelo de IA ocupa el puesto 1 actualmente?',
          a: `En {monthLabel}, {top1} lidera la clasificación general, seguido de {top2} en el puesto 2 (n.º 1 en LMArena Text y WebDev) y {top3} en el puesto 3. La clasificación se actualiza cada semana con los datos de las pruebas.`,
        },
        {
          q: '¿Qué puesto ocupa ChatGPT entre los modelos de IA?',
          a: `En {monthLabel}, {openAiModel}, el modelo del nivel superior de ChatGPT, ocupa el puesto 2 general (61 en Artificial Analysis v5.1 frente a 65 de Claude Opus 5.6) y el puesto 1 en LMArena Text y WebDev.`,
        },
        {
          q: '¿Cuál es el mejor LLM local que puedes ejecutar en casa?',
          a: 'Depende de tu VRAM disponible con margen de seguridad. Con una tarjeta de 8GB puedes usar Qwen 3.5 9B con fluidez y con 12GB puedes ejecutar Gemma 4 12B. En Mac de 16GB/24GB destacan Gemma 4 26B-A4B y DeepSeek-R1 14B. Las GPU de 24GB–32GB permiten usar Qwen 4 35B-A3B y Qwen 3.8 27B.',
        },
        {
          q: '¿Son los modelos de IA locales tan buenos como ChatGPT o Claude?',
          a: `Los mejores modelos de pesos abiertos ({bestLocal}, {secondLocal}) aún quedan por detrás de los mejores modelos en la nube en inteligencia general (43 frente a 65 en Artificial Analysis). Suelen bastar para tareas concretas como resumir, traducir y programar cosas sencillas con total privacidad. Usa la calculadora de PC vs nube para comparar el costo total del equipo y la electricidad con las suscripciones mensuales.`,
        },
      ],
  }, { monthLabel, top1, top2, top3, openAiModel, bestLocal, secondLocal });

  const vramPicks = [
    {
      vram: '8 GB VRAM (RTX 4060 / 3070)',
      safeMem: '~7 GB',
      slug: 'qwen-3-5-9b',
      modelName: 'Qwen 3.5 9B',
      alt: 'Gemma 4 E2B / Llama 3.1 8B',
      bestFor: pickLang(lang, {
        ko: '일상 대화·번역·요약 (8GB 표준)',
        en: 'Everyday chat, summaries & fast coding',
        ja: '日常のチャット、要約、素早いコーディング',
        es: 'Chat cotidiano, resúmenes y programación rápida',
      }),
    },
    {
      vram: '12 GB VRAM (RTX 3060 / 4070) · 16GB Mac',
      safeMem: '~11 GB',
      slug: 'gemma-4-12b',
      modelName: 'Gemma 4 12B (Multimodal)',
      alt: 'DeepSeek-R1 Distill 14B',
      bestFor: pickLang(lang, {
        ko: '이미지·음성 통합 멀티모달 · 256K 문맥',
        en: 'Text + vision + audio multimodal & 256K context',
        ja: 'テキスト・画像・音声に対応するマルチモーダル処理と256Kのコンテキスト',
        es: 'Procesamiento multimodal de texto, imágenes y audio con contexto de 256K',
      }),
    },
    {
      vram: '16 GB VRAM (RTX 5080 / 4080) · 24GB Mac',
      safeMem: '~15–16.8 GB',
      slug: 'gemma-4-26b-a4b',
      modelName: 'Gemma 4 26B-A4B (MoE 3.8B Active)',
      alt: 'DeepSeek-R1 Distill Qwen 14B',
      bestFor: pickLang(lang, {
        ko: '초고속 MoE 대화·추론·코딩 스위트스팟',
        en: 'Blazing MoE speed with 26B depth & thinking',
        ja: 'MoEの圧倒的な速さと26Bの深い思考力',
        es: 'Gran velocidad de MoE con la profundidad y el razonamiento de 26B',
      }),
    },
    {
      vram: '24–32 GB VRAM (RTX 4090 / 5090) · 32–64GB Mac',
      safeMem: '~23–44 GB',
      slug: 'qwen-4-35b-a3b',
      modelName: 'Qwen 4 35B-A3B / Qwen 3.8 27B',
      alt: 'Qwen 3 Coder 30B-A3B · EXAONE 4.5 33B',
      bestFor: pickLang(lang, {
        ko: '단일 워크스테이션 최강 로컬 LLM·코딩 에이전트',
        en: 'Best single-GPU reasoning, 1M context & coding agents',
        ja: '単一GPUで最高の推論性能、1Mのコンテキスト、コーディングエージェント',
        es: 'El mejor razonamiento con una sola GPU, contexto de 1M y agentes de programación',
      }),
    },
  ];

  const topGpus = [
    {
      slug: 'rtx-5090-32gb',
      name: 'NVIDIA RTX 5090 (32GB)',
      spec: '31 GB safe · 1,792 GB/s',
      tier: pickLang(lang, {
        ko: '소비자 GPU 속도·용량 1위 (32B+ 쾌적)',
        en: '#1 Consumer GPU (32B–35B MoE blazing fast)',
        ja: '一般向けGPU第1位（32B–35BのMoEが非常に高速）',
        es: 'GPU de consumo n.º 1 (MoE de 32B–35B a gran velocidad)',
      }),
    },
    {
      slug: 'rtx-5080-16gb',
      name: 'NVIDIA RTX 5080 (16GB)',
      spec: '15 GB safe · 960 GB/s',
      tier: pickLang(lang, {
        ko: '14B~26B MoE 초고속 가성비 게이밍+AI',
        en: 'Fast 14B–26B MoE sweet spot at half 5090 price',
        ja: '5090の半額で14B–26BのMoEを高速に実行できる好バランス',
        es: 'Excelente equilibrio para MoE de 14B–26B a gran velocidad por la mitad del precio de la 5090',
      }),
    },
    {
      slug: 'mac-studio-m5-max-128gb',
      name: 'Mac Studio M5 Max (128GB)',
      spec: '89.6 GB safe · 614 GB/s',
      tier: pickLang(lang, {
        ko: '단일 사용자 70B+ 조용한 최고 속도',
        en: 'Fastest quiet single-user 70B+ workstation',
        ja: '70B+を1人で使うのに最速の静音ワークステーション',
        es: 'La estación de trabajo silenciosa más rápida para un solo usuario con 70B+',
      }),
    },
    {
      slug: 'nvidia-dgx-spark-128gb',
      name: 'NVIDIA DGX Spark (128GB)',
      spec: '89.6 GB safe · 273 GB/s',
      tier: pickLang(lang, {
        ko: '네이티브 CUDA · 70B 파인튜닝 · FP4 200B',
        en: 'Native CUDA, 70B LoRA fine-tuning & FP4 up to 200B',
        ja: 'ネイティブCUDA、70BのLoRA微調整、FP4で最大200B',
        es: 'CUDA nativo, ajuste fino con LoRA de 70B y hasta 200B en FP4',
      }),
    },
    {
      slug: 'mac-mini-m4-24gb',
      name: 'Mac mini M4 (24GB)',
      spec: '16.8 GB safe · 120 GB/s',
      tier: pickLang(lang, {
        ko: '월 3~4천원 전기료 24시간 입문 홈 AI 서버',
        en: 'Silent 24/7 14B–26B MoE starter home AI node',
        ja: '14B–26BのMoE向け静音ホームAIノード（入門用、24/7）',
        es: 'Nodo doméstico de IA silencioso 24/7 para iniciarte con MoE de 14B–26B',
      }),
    },
    {
      slug: 'rtx-3060-12gb',
      name: 'NVIDIA RTX 3060 (12GB)',
      spec: '11 GB safe · 360 GB/s',
      tier: pickLang(lang, {
        ko: '가성비 중고 12GB VRAM 입문 최강',
        en: 'Budget 12GB VRAM king for 9B–14B models',
        ja: '9B–14Bモデル向けでコスパ最高の12GB VRAM搭載機',
        es: 'La mejor opción económica con 12GB de VRAM para modelos de 9B–14B',
      }),
    },
  ];

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: heroTitle,
    description: copy.metaDescription,
    url: buildCanonicalUrl(`/${lang}/rankings/`),
    publisher: { '@type': 'Organization', name: SITE_NAME },
    itemListElement: combinedTop.slice(0, 10).map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: `${entry.name} (${entry.track.toUpperCase()} · ${entry.scoreDisplay})`,
      url: entry.localModelSlug
        ? buildCanonicalUrl(`/${lang}/model/${entry.localModelSlug}/`)
        : entry.officialUrl,
    })),
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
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
        item: buildCanonicalUrl(`/${lang}/rankings/`),
      },
    ],
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([itemListJsonLd, faqJsonLd, breadcrumbJsonLd]),
        }}
      />

      {/* Hero with Answer-First Summary */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-emerald-900 p-7 text-white shadow-sm sm:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.badge}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40">
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {copy.lastSyncedLabel}: {RANKINGS.lastSynced}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl">
          {heroTitle}
        </h1>
        <p className="mt-3 max-w-4xl text-sm leading-relaxed text-blue-100 sm:text-base">
          {pickLang(lang, {
            ko: `{lastSynced} 기준 전 세계 AI 종합 순위는 {top1}, {top2}, {top3}가 최상위 3강을 형성하고 있으며, 오픈웨이트 로컬 AI는 {bestLocal}와 {secondLocal}가 선두를 달리고 있습니다. LMArena · Artificial Analysis · SWE-bench Verified · Hugging Face 실측 데이터를 한 표에서 비교하고 내 PC에서 실행 가능한지 바로 확인하세요.`,
            en: `As of {lastSynced}, the top AI models overall are {top1}, {top2}, and {top3}, followed by leading open-weight models {bestLocal} and {secondLocal}. Compare local and cloud AI side by side using LMArena, Artificial Analysis, SWE-bench Verified, and Hugging Face data—and check what hardware each local model actually needs.`,
            ja: `{lastSynced}時点のAIモデル総合上位は{top1}、{top2}、{top3}で、重みを公開しているモデルのトップを走る{bestLocal}と{secondLocal}が続きます。LMArena、Artificial Analysis、SWE-bench Verified、Hugging FaceのデータでローカルAIとクラウドAIを比較し、各ローカルモデルに実際に必要な機器を確認できます。`,
            es: `A fecha de {lastSynced}, {top1}, {top2} y {top3} lideran la clasificación general de IA. Les siguen {bestLocal} y {secondLocal}, los mejores modelos de pesos abiertos. Compara la IA local y en la nube con datos de LMArena, Artificial Analysis, SWE-bench Verified y Hugging Face y comprueba qué equipo necesita cada modelo local.`,
          }, { lastSynced: RANKINGS.lastSynced, top1, top2, top3, bestLocal, secondLocal })}
        </p>

        {/* Answer-First 4-Card Executive Summary */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
              {pickLang(lang, {
                ko: '종합 1위 (Cloud)',
                en: 'Best Overall (Cloud)',
                ja: '総合トップ（クラウド）',
                es: 'Mejor modelo general (nube)',
              })}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{top1}</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
              {pickLang(lang, {
                ko: 'ChatGPT / OpenAI 최고 모델',
                en: 'Best ChatGPT / OpenAI',
                ja: 'ChatGPT / OpenAIのトップモデル',
                es: 'Lo mejor de ChatGPT / OpenAI',
              })}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">
              {openAiModel} · LMArena #1
            </p>
          </div>
          <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
              {pickLang(lang, {
                ko: '오픈웨이트 로컬 1위',
                en: 'Best Open-Weight Local',
                ja: '重み公開のローカルモデルでトップ',
                es: 'Mejor modelo local de pesos abiertos',
              })}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{bestLocal}</p>
          </div>
          <Link
            href={`/${lang}/model/qwen-4-35b-a3b/`}
            className="rounded-xl bg-white/10 p-3.5 backdrop-blur-xs ring-1 ring-white/15 transition hover:bg-white/20"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-200">
              {pickLang(lang, {
                ko: '단일 24GB GPU 최강 로컬',
                en: 'Best Single 24GB GPU Local',
                ja: '24GBのGPU単体で動く最高のローカルモデル',
                es: 'Mejor modelo local para una sola GPU de 24GB',
              })}
            </p>
            <p className="mt-1 text-sm font-extrabold text-white">{singleGpuLocal} →</p>
          </Link>
        </div>
      </section>

      <CompareLinks lang={lang} />
      {/* Interactive Local vs Cloud Rankings Explorer */}
      <RankingsExplorer copy={copy} locale={lang} catalog={localizeForClient(RANKINGS, lang)} />

      {/* Best Local LLM by VRAM Table (targets: best local llm, local llm ranking) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
              <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>
                {pickLang(lang, {
                  ko: `VRAM 용량별 최고의 로컬 LLM 추천 ({monthLabel})`,
                  en: `Best Local LLM Models Ranked by VRAM ({monthLabel})`,
                  ja: `VRAM容量別ローカルLLMランキング（{monthLabel}）`,
                  es: `Los mejores LLM locales según la VRAM ({monthLabel})`,
                }, { monthLabel })}
              </span>
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {pickLang(lang, {
                ko: '최고의 로컬 LLM은 내 그래픽카드·맥 메모리에 따라 달라집니다. 8GB는 9B, 12GB는 12B 멀티모달, 16GB는 26B MoE, 24GB+는 35B MoE가 최적입니다 (Q4_K_M·OS 여유분 반영).',
                en: 'The best local LLM depends on your VRAM: 8GB cards run 9B models smoothly, 12GB opens 12B multimodal, 16GB unlocks 26B MoE & 14B reasoning, and 24GB reaches 35B-class MoE models (Q4_K_M with OS headroom).',
                ja: '最適なローカルLLMはVRAM容量によって変わります。8GBでは9Bが快適に動き、12GBなら12Bのマルチモーダルモデル、16GBなら26BのMoEや14Bの推論モデル、24GBなら35BクラスのMoEが使えます（Q4_K_MでOS用の余裕を確保）。',
                es: 'El mejor LLM local depende de tu VRAM. Con 8GB puedes ejecutar modelos de 9B con fluidez, con 12GB los multimodales de 12B, con 16GB los MoE de 26B y los de razonamiento de 14B, y con 24GB los MoE de la clase 35B (Q4_K_M con margen para el sistema operativo).',
              })}
            </p>
          </div>
          <Link
            href={`/${lang}/`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <span>{pickLang(lang, {
              ko: '내 PC VRAM 3초 자동 진단',
              en: 'Check My PC VRAM Free',
              ja: 'PCのVRAMを無料で確認',
              es: 'Comprueba gratis la VRAM de tu PC',
            })}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-4 py-3">{pickLang(lang, {
                  ko: '하드웨어 / VRAM 구간',
                  en: 'Hardware / VRAM Tier',
                  ja: 'ハードウェア / VRAM区分',
                  es: 'Hardware / Nivel de VRAM',
                })}</th>
                <th className="px-4 py-3">{pickLang(lang, {
                  ko: '안전 가용',
                  en: 'Safe Mem',
                  ja: '余裕を見込んだ使用可能メモリ',
                  es: 'Memoria con margen de seguridad',
                })}</th>
                <th className="px-4 py-3">{pickLang(lang, {
                  ko: '1순위 추천 로컬 LLM',
                  en: '#1 Local LLM Pick',
                  ja: 'おすすめローカルLLM第1位',
                  es: 'LLM local recomendado n.º 1',
                })}</th>
                <th className="px-4 py-3">{pickLang(lang, {
                  ko: '주요 대안',
                  en: 'Strong Alternatives',
                  ja: 'その他の有力候補',
                  es: 'Otras buenas opciones',
                })}</th>
                <th className="px-4 py-3">{pickLang(lang, {
                  ko: '최적 용도',
                  en: 'Best For',
                  ja: 'おすすめの用途',
                  es: 'Uso ideal',
                })}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {vramPicks.map((row) => (
                <tr key={row.slug} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{row.vram}</td>
                  <td className="px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                    {row.safeMem}
                  </td>
                  <td className="px-4 py-3 font-bold">
                    <Link
                      href={`/${lang}/model/${row.slug}/`}
                      className="text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {row.modelName} →
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{row.alt}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{row.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Where Does ChatGPT Rank? + AI Benchmarks Explained */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <MessageSquare className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>
              {pickLang(lang, {
                ko: 'ChatGPT는 지금 AI 순위에서 몇 위인가요?',
                en: 'Where Does ChatGPT Rank Right Now?',
                ja: 'ChatGPTは現在何位ですか？',
                es: '¿Qué puesto ocupa ChatGPT ahora?',
              })}
            </span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {pickLang(lang, {
              ko: `ChatGPT 최상위 티어를 구동하는 {openAiModel}(2026년 12월 11일 공개)는 Artificial Analysis 지능 지수 v5.1에서 61점으로 Claude Opus 5.6(65점)·Claude Fable 5.2(62점)의 뒤를 잇고, 작업당 비용은 $8.71로 Opus 5.6($11.54)보다 약 25% 낮습니다(2026년 12월 26일 확인). 특히 LMArena 블라인드 선호도 텍스트(Max)·웹개발(WebDev) 부문에서는 단독 1위를 기록 중입니다.`,
              en: `{openAiModel} (released Dec 11, 2026)—the flagship model behind ChatGPT—scores 61 on the Artificial Analysis Intelligence Index v5.1, behind Claude Opus 5.6 (65) and Claude Fable 5.2 (62), at about 25% lower cost per task than Opus 5.6 ($8.71 vs $11.54, checked Dec 26, 2026), and holds #1 on LMArena Text (Max) and WebDev.`,
              ja: `ChatGPTの主力モデル{openAiModel}（2026年12月11日公開）は、Artificial Analysis Intelligence Index v5.1で61点を獲得し、Claude Opus 5.6（65点）とClaude Fable 5.2（62点）に続きます。タスクあたりの費用はOpus 5.6より約25%低く（$8.71対$11.54、2026年12月26日確認）、LMArena Text (Max) とWebDevで1位です。`,
              es: `{openAiModel}, el modelo insignia de ChatGPT lanzado el 11 de diciembre de 2026, obtiene 61 puntos en Artificial Analysis Intelligence Index v5.1, por detrás de Claude Opus 5.6 (65) y Claude Fable 5.2 (62). Su costo por tarea es un 25% menor aproximadamente que el de Opus 5.6 ($8.71 frente a $11.54, verificado el 26 de diciembre de 2026). Ocupa el puesto 1 en LMArena Text (Max) y WebDev.`,
            }, { openAiModel })}
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {pickLang(lang, {
              ko: '장기 자율 코딩 에이전트·복합 문서 작성은 Claude Opus 5.6이 앞서며, 100만 토큰 영상·음성·PDF 멀티모달 분석은 Google Gemini 4(Google AI Pro 이상)가 강점입니다.',
              en: 'Pick Claude Opus 5.6 for long-horizon coding agents and nuanced writing, GPT-6.3 Astra for WebDev, science, and cost-efficient reasoning, or Gemini 4 for native 1M-token video/audio/PDF analysis.',
              ja: '長期的に作業するコーディングエージェントや繊細な文章表現にはClaude Opus 5.6、WebDev、科学、費用対効果の高い推論にはGPT-6.3 Astra、動画・音声・PDFの1Mトークンのネイティブ分析にはGemini 4がおすすめです。',
              es: 'Elige Claude Opus 5.6 para agentes de programación de largo plazo y escritura con matices, GPT-6.3 Astra para WebDev, ciencia y razonamiento rentable, o Gemini 4 para análisis nativo de video, audio y PDF con 1M de tokens.',
            })}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/${lang}/cloud-ai/`}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <span>{pickLang(lang, {
                ko: 'ChatGPT · Claude · Gemini 0원/유료 비교',
                en: 'Compare ChatGPT vs Claude vs Gemini Plans',
                ja: 'ChatGPT・Claude・Geminiのプランを比較',
                es: 'Compara los planes de ChatGPT, Claude y Gemini',
              })}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>
              {pickLang(lang, {
                ko: 'AI 벤치마크마다 순위가 다른 이유 (핵심 지표 해설)',
                en: 'AI Benchmarks Explained: Why Leaderboards Differ',
                ja: 'AIベンチマーク解説：ランキングによって順位が異なる理由',
                es: 'Pruebas de IA explicadas. ¿Por qué varían las clasificaciones?',
              })}
            </span>
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong className="text-slate-900 dark:text-white">Artificial Analysis Index:</strong>{' '}
              {pickLang(lang, {
                ko: '추론·수학·코딩·지식·비용 효율을 종합한 객관적 복합 지수.',
                en: 'Composite score blending reasoning, math, coding, knowledge, and speed/cost.',
                ja: '推論、数学、コーディング、知識、速度とコストを組み合わせた総合スコアです。',
                es: 'Puntuación que combina razonamiento, matemáticas, programación, conocimientos, velocidad y costo.',
              })}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">LMArena (Chatbot Arena):</strong>{' '}
              {pickLang(lang, {
                ko: '실제 사람들이 모델 이름을 가린 블라인드 투표로 뽑은 체감 만족도(Elo).',
                en: 'Blind human side-by-side Elo votes capturing real-world style and helpfulness.',
                ja: '人がモデル名を伏せた回答を並べて比較し、実際の文体や有用性を投票で評価したEloです。',
                es: 'Votos Elo de personas que comparan respuestas a ciegas para valorar su estilo y utilidad en la práctica.',
              })}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">SWE-bench Verified &amp; Terminal-Bench:</strong>{' '}
              {pickLang(lang, {
                ko: '실제 GitHub 이슈 수정·터미널 코딩 에이전트 해결률을 측정.',
                en: 'Real GitHub issue resolution and multi-step terminal agent execution rates.',
                ja: '実際のGitHubの課題の解決率と、エージェントがターミナルで複数の手順を実行できた割合です。',
                es: 'Tasas de resolución de incidencias reales de GitHub y de ejecución de tareas de varios pasos por agentes en la terminal.',
              })}
            </li>
            <li>
              <strong className="text-slate-900 dark:text-white">Hugging Face Open ASR / Image &amp; Video Arenas:</strong>{' '}
              {pickLang(lang, {
                ko: '음성인식 오류율(WER) 및 이미지·영상 블라인드 화질 평가.',
                en: 'Word error rate (WER) for speech models and blind visual Elo for image/video.',
                ja: '音声モデルは単語誤り率（WER）、画像・動画はモデル名を伏せた画質評価のEloを使います。',
                es: 'Tasa de error de palabras (WER) para modelos de voz y Elo visual en pruebas a ciegas para imágenes y videos.',
              })}
            </li>
          </ul>
        </section>
      </div>

      {/* GPU & Mac Ranking Summary for Local AI (targets: gpu ranking, rtx 5090 vs 5080, mac studio vs dgx spark) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
              <Cpu className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>
                {pickLang(lang, {
                  ko: '로컬 AI용 GPU · Mac 하드웨어 순위 요약',
                  en: 'GPU & Mac Ranking for Local AI (2026)',
                  ja: 'ローカルAI向けGPU・Macランキング (2026)',
                  es: 'Clasificación de GPU y Mac para IA local (2026)',
                })}
              </span>
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {pickLang(lang, {
                ko: '로컬 LLM 속도는 메모리 용량(모델 적재 여부)과 메모리 대역폭(tok/s)이 결정합니다.',
                en: 'Local LLM capability is governed by safe memory capacity (what fits) and memory bandwidth (tok/s generation speed).',
                ja: 'ローカルLLMでは、余裕を見込んだメモリ容量で読み込めるモデルが決まり、メモリ帯域幅で生成速度（tok/s）が決まります。',
                es: 'La memoria disponible con margen de seguridad determina qué LLM locales caben y el ancho de banda de la memoria determina la velocidad de generación (tok/s).',
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${lang}/guides/rtx-5090-vs-rtx-5080-local-ai/`}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
            >
              {pickLang(lang, {
                ko: 'RTX 5090 vs 5080 비교 가이드 →',
                en: 'RTX 5090 vs 5080 for Local AI →',
                ja: 'ローカルAI向けにRTX 5090と5080を比較 →',
                es: 'RTX 5090 vs 5080 para IA local →',
              })}
            </Link>
            <Link
              href={`/${lang}/roi/`}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              {pickLang(lang, {
                ko: 'Mac Studio vs DGX Spark 계산기 →',
                en: 'Mac Studio vs DGX Spark Calculator →',
                ja: 'Mac Studio vs DGX Spark 比較計算ツール →',
                es: 'Calculadora de Mac Studio vs DGX Spark →',
              })}
            </Link>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topGpus.map((gpu) => (
            <Link
              key={gpu.slug}
              href={`/${lang}/device/${gpu.slug}/`}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-600"
            >
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">{gpu.name}</p>
              <p className="mt-1 font-mono text-xs text-blue-600 dark:text-blue-400">{gpu.spec}</p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{gpu.tier}</p>
            </Link>
          ))}
        </div>
      </section>

      <AdSlot slotId="rankings-mid-leaderboard" variant="horizontal" />

      {/* FAQ Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
          <HelpCircle className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {pickLang(lang, {
              ko: 'AI 모델 순위 자주 묻는 질문 (FAQ)',
              en: 'AI Model Ranking FAQ',
              ja: 'AIモデルランキングのよくある質問（FAQ）',
              es: 'Preguntas frecuentes sobre la clasificación de modelos de IA',
            })}
          </h2>
        </div>
        <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800">
          {faqs.map((faq, idx) => (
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
        url={buildCanonicalUrl(`/${lang}/rankings/`)}
        title={heroTitle}
        hashtags={['AIRanking', 'LocalAI', 'LLM', 'AISpecLab']}
      />

      {/* Hardware Scanner CTA */}
      <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-blue-600 p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="text-lg font-extrabold">{copy.scannerBannerTitle}</h2>
          <p className="mt-1 text-sm text-blue-100">{copy.scannerBannerSubtitle}</p>
        </div>
        <Link
          href={`/${lang}/`}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
        >
          <span>{copy.scannerBannerCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <AdSlot slotId="rankings-bottom-rectangle" variant="rectangle" />
    </div>
  );
}
